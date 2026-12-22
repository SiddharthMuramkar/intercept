/**
 * claude-config-cascade — pure deterministic Widget engine (ADR-0001).
 *
 * Zero React, zero DOM, zero I/O, zero clocks, standalone client-safe module.
 */

import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  type GoalEvaluationResult,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  type TutorCommandResult,
  type TutorWidgetCommand,
  TutorWidgetCommandSchema,
  type WidgetEngine,
  type WidgetMode,
  type WidgetStateSnapshot,
  type WidgetValidTargets,
} from "@/widgets/contract";
import {
  CASCADE_SETTING_FIELDS,
  type CascadeConsequence,
  type CascadeConsequenceStatus,
  type CascadeRecordedAction,
  type CascadeSettingField,
  type CascadeSettings,
  CascadeSettingsSchema,
  type CascadeStep,
  type ClaudeConfigCascadeAction,
  type ClaudeConfigCascadeConfig,
  ClaudeConfigCascadeConfigSchema,
  type ClaudeConfigCascadeState,
  type EvaluatedRuleMatch,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

export function getNodeLabel(config: ClaudeConfigCascadeConfig, nodeId: string): string {
  return config.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

function lastStepIndex(config: ClaudeConfigCascadeConfig): number {
  return config.steps.length - 1;
}

function clampStep(config: ClaudeConfigCascadeConfig, index: number): number {
  return Math.max(0, Math.min(lastStepIndex(config), index));
}

// ---------------------------------------------------------------------------
// Pure domain evaluators (permissions, skill collisions, .claude/rules globs)
// ---------------------------------------------------------------------------

export function resolveEffectivePermission(input: {
  broadDenyPresent: boolean;
  narrowAllowPresent: boolean;
  workspaceTrusted: boolean;
  hasAskRule: boolean;
}): "deny" | "ask" | "ask_untrusted_project" | "allow" {
  // Exact order per docs/en/permissions: deny -> ask -> allow across ALL scopes.
  // First match wins; narrow allow never overrides a broad deny.
  if (input.broadDenyPresent) {
    return "deny";
  }
  if (input.hasAskRule) {
    return "ask";
  }
  if (input.narrowAllowPresent) {
    return input.workspaceTrusted ? "allow" : "ask_untrusted_project";
  }
  return "ask";
}

export function resolveSkillCollision(input: {
  enterprise: boolean;
  personal: boolean;
  project: boolean;
  legacyCommand: boolean;
}): {
  winner: "enterprise_skill" | "personal_skill" | "project_skill" | "legacy_command" | "none";
  reason: string;
} {
  if (input.enterprise) {
    return {
      winner: "enterprise_skill",
      reason: "Enterprise managed skills override personal, project, and legacy commands.",
    };
  }
  if (input.personal) {
    return {
      winner: "personal_skill",
      reason: "Personal (~/.claude/skills/) overrides project skills and legacy commands.",
    };
  }
  if (input.project) {
    return {
      winner: "project_skill",
      reason: input.legacyCommand
        ? "Project skill wins collision over legacy .claude/commands/<name>.md."
        : "Project skill (.claude/skills/) is active and shared via VCS.",
    };
  }
  if (input.legacyCommand) {
    return {
      winner: "legacy_command",
      reason: "Legacy .claude/commands/<name>.md still runs when no skill shares the name.",
    };
  }
  return { winner: "none", reason: "No matching skill or command defined." };
}

function expandBraces(pattern: string): string[] {
  const open = pattern.indexOf("{");
  if (open === -1) return [pattern];
  const close = pattern.indexOf("}", open);
  if (close === -1) return [pattern];
  const prefix = pattern.slice(0, open);
  const suffix = pattern.slice(close + 1);
  const body = pattern.slice(open + 1, close);
  const results: string[] = [];
  for (const part of body.split(",")) {
    for (const tail of expandBraces(`${prefix}${part}${suffix}`)) {
      results.push(tail);
    }
  }
  return results;
}

function matchSegment(patternSeg: string, pathSeg: string): boolean {
  let pi = 0;
  let si = 0;
  let starPi = -1;
  let starSi = -1;
  while (si < pathSeg.length) {
    const pc = patternSeg[pi];
    const sc = pathSeg[si];
    if (pc === "?" || pc === sc) {
      pi += 1;
      si += 1;
    } else if (pc === "*") {
      starPi = pi;
      pi += 1;
      starSi = si;
    } else if (starPi !== -1) {
      pi = starPi + 1;
      starSi += 1;
      si = starSi;
    } else {
      return false;
    }
  }
  while (pi < patternSeg.length && patternSeg[pi] === "*") {
    pi += 1;
  }
  return pi === patternSeg.length;
}

function matchSegments(patternSegs: string[], pathSegs: string[], pi: number, si: number): boolean {
  if (pi === patternSegs.length && si === pathSegs.length) return true;
  if (pi === patternSegs.length) return false;
  const pSeg = patternSegs[pi];
  if (pSeg === "**") {
    if (matchSegments(patternSegs, pathSegs, pi + 1, si)) return true;
    if (si < pathSegs.length) return matchSegments(patternSegs, pathSegs, pi, si + 1);
    return false;
  }
  if (si === pathSegs.length || pSeg === undefined) return false;
  const sSeg = pathSegs[si];
  if (sSeg === undefined || !matchSegment(pSeg, sSeg)) return false;
  return matchSegments(patternSegs, pathSegs, pi + 1, si + 1);
}

/**
 * Pure, ReDoS-free glob matcher for `.claude/rules/` `paths:` YAML arrays.
 * Supports `*`, `**`, `?`, and single-level `{a,b}` brace expansion.
 */
export function matchRuleGlob(pattern: string, filePath: string): boolean {
  const normalizedPath = filePath.replace(/^\/+/, "");
  const pathSegs = normalizedPath.split("/").filter((s) => s.length > 0);
  for (const expanded of expandBraces(pattern.replace(/^\/+/, ""))) {
    const patternSegs = expanded.split("/").filter((s) => s.length > 0);
    if (matchSegments(patternSegs, pathSegs, 0, 0)) {
      return true;
    }
  }
  return false;
}

function evaluateRules(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): EvaluatedRuleMatch[] {
  const s = state.settings;
  const yamlInvalid = !s.ruleFrontmatterValid;
  const triggerCanLazyLoad = s.ruleTriggerTool !== "sed_i";

  return config.rules.map((rule) => {
    if (yamlInvalid || s.rulePlacement === "root_claude_md") {
      return {
        ruleId: rule.id,
        filename: rule.filename,
        paths: rule.paths,
        loadedUnconditionally: true,
        matchedFiles: [...config.candidateFiles],
      };
    }
    const matchedFiles = triggerCanLazyLoad
      ? config.candidateFiles.filter((file) => rule.paths.some((glob) => matchRuleGlob(glob, file)))
      : [];
    return {
      ruleId: rule.id,
      filename: rule.filename,
      paths: rule.paths,
      loadedUnconditionally: false,
      matchedFiles,
    };
  });
}

// ---------------------------------------------------------------------------
// Invariants (scoped strictly to config.activeInvariantFields)
// ---------------------------------------------------------------------------

interface InvariantRule {
  readonly code: string;
  readonly field: CascadeSettingField;
  readonly isBroken: (value: CascadeSettings[CascadeSettingField], s: CascadeSettings) => boolean;
  readonly message: string;
  readonly preferredTiers: readonly string[];
}

const INVARIANT_RULES: readonly InvariantRule[] = [
  {
    code: "SHARED_IN_VCS",
    field: "sharedRuleLocation",
    isBroken: (v) => v !== "project_vcs",
    message: "Team conventions are outside VCS and will not sync across engineers",
    preferredTiers: ["user", "local"],
  },
  {
    code: "PROHIBITION_LAYER",
    field: "prohibitionLayer",
    isBroken: (v) => v !== "settings_permission" && v !== "hook",
    message: "Hard prohibition relies on advisory CLAUDE.md prose instead of deny rules",
    preferredTiers: ["project", "managed"],
  },
  {
    code: "MUST_RUN_LAYER",
    field: "mustRunLayer",
    isBroken: (v) => v !== "hook",
    message: "Must-run check is not wired to a deterministic hook",
    preferredTiers: ["project", "managed"],
  },
  {
    code: "IMPORT_EAGER_TRUTH",
    field: "importExpectation",
    isBroken: (v) => v !== "eager_startup",
    message: "@import expands eagerly at startup (max 4 hops), not lazily on demand",
    preferredTiers: ["project"],
  },
  {
    code: "SETTINGS_FILE_TARGET",
    field: "settingsFileTarget",
    isBroken: (v) => v !== "claude_settings_json",
    message: "permissions/hooks inside ~/.claude.json are silently ignored",
    preferredTiers: ["user", "project"],
  },
  {
    code: "SKILL_TEAM_SCOPE",
    field: "skillLocation",
    isBroken: (v) => v !== "project_skill",
    message: "Shared workflow should live in VCS .claude/skills/<name>/SKILL.md",
    preferredTiers: ["user", "project"],
  },
  {
    code: "SKILL_CONTEXT_FORK",
    field: "skillContextMode",
    isBroken: (v) => v !== "fork",
    message: "Verbose skill runs inline and pollutes the main conversation context",
    preferredTiers: ["project"],
  },
  {
    code: "SKILL_SIDE_EFFECT_GUARD",
    field: "skillDisableModelInvocation",
    isBroken: (v) => v !== true,
    message: "Side-effecting skill allows automatic model invocation",
    preferredTiers: ["project"],
  },
  {
    code: "SKILL_SPEC_COMPATIBLE",
    field: "skillUploadStrictSpec",
    isBroken: (v) => v !== true,
    message: "External Skills upload rejects frontmatter keys beyond the 6 spec fields",
    preferredTiers: ["project"],
  },
  {
    code: "RULE_YAML_VALID",
    field: "ruleFrontmatterValid",
    isBroken: (v) => v !== true,
    message: "Malformed YAML frontmatter silently loads .claude/rules/ unconditionally",
    preferredTiers: ["project"],
  },
  {
    code: "RULE_PLACEMENT",
    field: "rulePlacement",
    isBroken: (v) => v !== "path_scoped_rules",
    message: "Scattered directory conventions belong in .claude/rules/ with paths: globs",
    preferredTiers: ["project", "local"],
  },
  {
    code: "RULE_TRIGGER_TOOL",
    field: "ruleTriggerTool",
    isBroken: (v) => v === "sed_i",
    message: "Bulk shell edits (sed -i) bypass lazy rule and subdir CLAUDE.md loading",
    preferredTiers: ["project"],
  },
  {
    code: "COMPACT_AWARENESS",
    field: "afterCompactAwareness",
    isBroken: (v) => v !== true,
    message: "Path-scoped rules are not auto-reloaded after /compact until re-triggered",
    preferredTiers: ["project"],
  },
  {
    code: "EXECUTION_MODE_FIT",
    field: "executionMode",
    isBroken: (v, s) => {
      if (v === "bypassPermissions") return true;
      if (s.taskComplexity === "multi_file_ambiguous") return v !== "plan";
      return v === "plan";
    },
    message: "Permission/execution mode does not fit task scope and blast radius",
    preferredTiers: ["cli", "project"],
  },
  {
    code: "EXPLORE_ISOLATION",
    field: "exploreSubagentAttached",
    isBroken: (v, s) => s.taskComplexity === "multi_file_ambiguous" && v !== true,
    message: "Large discovery runs inline instead of isolated read-only Explore subagent",
    preferredTiers: ["project"],
  },
];

function findTargetNode(
  config: ClaudeConfigCascadeConfig,
  preferredTiers: readonly string[],
): string | undefined {
  for (const tier of preferredTiers) {
    const match = config.nodes.find((n) => n.tier === tier);
    if (match) return match.id;
  }
  return config.nodes[0]?.id;
}

function getBrokenInvariants(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): { code: string; targetId?: string; message: string }[] {
  const active = new Set(config.activeInvariantFields);
  return INVARIANT_RULES.filter((rule) => {
    if (!active.has(rule.field)) return false;
    return rule.isBroken(state.settings[rule.field], state.settings);
  }).map((rule) => {
    const targetId = findTargetNode(config, rule.preferredTiers);
    return {
      code: rule.code,
      ...(targetId ? { targetId } : {}),
      message: rule.message,
    };
  });
}

// ---------------------------------------------------------------------------
// Live consequence readout
// ---------------------------------------------------------------------------

function makeConsequence(
  status: CascadeConsequenceStatus,
  headline: string,
  detail: string,
  effectivePermission: CascadeConsequence["effectivePermission"],
): CascadeConsequence {
  return {
    status,
    headline,
    detail,
    effectivePermission,
    healthy: status === "healthy",
  };
}

function describeConsequence(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): CascadeConsequence {
  const s = state.settings;
  const active = new Set(config.activeInvariantFields);
  const effectivePermission = resolveEffectivePermission({
    broadDenyPresent: s.broadDenyPresent,
    narrowAllowPresent: s.narrowAllowPresent,
    workspaceTrusted: s.workspaceTrusted,
    hasAskRule: false,
  });

  if (active.has("sharedRuleLocation") && s.sharedRuleLocation !== "project_vcs") {
    return makeConsequence(
      "user_scope_leak",
      "Team standards sit outside VCS",
      "~/.claude/CLAUDE.md and gitignored CLAUDE.local.md are personal only. Move shared rules to ./CLAUDE.md or .claude/CLAUDE.md.",
      effectivePermission,
    );
  }
  if (active.has("settingsFileTarget") && s.settingsFileTarget === "claude_json_root") {
    return makeConsequence(
      "claude_json_trap",
      "~/.claude.json silently ignores settings",
      "permissions, hooks, and env belong in settings.json tiers—~/.claude.json holds account state, trust flags, and local/user MCP entries.",
      effectivePermission,
    );
  }
  if (
    (active.has("prohibitionLayer") &&
      s.prohibitionLayer !== "settings_permission" &&
      s.prohibitionLayer !== "hook") ||
    (active.has("mustRunLayer") && s.mustRunLayer !== "hook")
  ) {
    return makeConsequence(
      "enforcement_mismatch",
      "Enforcement triad mismatch (v1.2)",
      "Use CLAUDE.md for preferences, settings permission rules for hard prohibitions, and hooks for actions that must execute every time.",
      effectivePermission,
    );
  }
  if (active.has("importExpectation") && s.importExpectation === "lazy_token_savings") {
    return makeConsequence(
      "import_token_myth",
      "@import loads eagerly at startup",
      "@path imports organize files cleanly (max 4 hops) but expand at launch; use .claude/rules/ with paths: globs for conditional loading.",
      effectivePermission,
    );
  }
  if (active.has("skillLocation") && s.skillLocation !== "project_skill") {
    return makeConsequence(
      "skill_scope_misconfigured",
      "Skill/command not shared in project skills",
      "Custom commands merged into skills. Share team workflows under .claude/skills/<name>/SKILL.md (skills win collisions over legacy commands).",
      effectivePermission,
    );
  }
  if (active.has("skillContextMode") && s.skillContextMode !== "fork") {
    return makeConsequence(
      "skill_context_pollution",
      "Verbose skill executes inline",
      "Set context: fork in SKILL.md frontmatter so exploratory output runs in an isolated subagent instead of filling main chat context.",
      effectivePermission,
    );
  }
  if (active.has("skillUploadStrictSpec") && !s.skillUploadStrictSpec) {
    return makeConsequence(
      "skill_upload_rejected",
      "External Skills API rejects extra frontmatter",
      "claude.ai / Skills API uploads allow only name, description, license, compatibility, metadata, and allowed-tools.",
      effectivePermission,
    );
  }
  if (active.has("ruleFrontmatterValid") && !s.ruleFrontmatterValid) {
    return makeConsequence(
      "yaml_parse_unconditional",
      "YAML error loads rule unconditionally",
      "When paths: frontmatter fails to parse, Claude Code drops the filter and loads the rule at every session start. Check with claude --debug.",
      effectivePermission,
    );
  }
  if (
    (active.has("rulePlacement") && s.rulePlacement !== "path_scoped_rules") ||
    (active.has("ruleTriggerTool") && s.ruleTriggerTool === "sed_i")
  ) {
    return makeConsequence(
      "rule_bloat_or_trigger_miss",
      "Conditional rule loading bypassed",
      "Keep scattered conventions in .claude/rules/*.md with paths: globs and inspect/edit via Read/Write/Edit (sed -i does not trigger lazy load).",
      effectivePermission,
    );
  }
  if (active.has("afterCompactAwareness") && !s.afterCompactAwareness) {
    return makeConsequence(
      "compaction_rule_loss",
      "Path-scoped rules lost after /compact",
      "After compaction, root CLAUDE.md and unscoped rules reload automatically; paths: rules stay dropped until a matching file is touched again.",
      effectivePermission,
    );
  }
  if (active.has("executionMode") && s.executionMode === "bypassPermissions") {
    return makeConsequence(
      "unsafe_permission_mode",
      "bypassPermissions unsafe outside isolated sandbox",
      "bypassPermissions is refused under root/sudo and ignores safety prompts. Reserve it for ephemeral containers/VMs only.",
      effectivePermission,
    );
  }
  if (
    active.has("executionMode") &&
    ((s.taskComplexity === "multi_file_ambiguous" && s.executionMode !== "plan") ||
      (s.taskComplexity === "single_file_scoped" && s.executionMode === "plan"))
  ) {
    return makeConsequence(
      "plan_mode_mismatch",
      "Execution mode mismatches task complexity",
      s.taskComplexity === "multi_file_ambiguous"
        ? "Multi-file ambiguous changes belong in Plan Mode before editing."
        : "Small single-file tasks with clear repro traces run faster via direct execution.",
      effectivePermission,
    );
  }
  if (
    active.has("exploreSubagentAttached") &&
    s.taskComplexity === "multi_file_ambiguous" &&
    !s.exploreSubagentAttached
  ) {
    return makeConsequence(
      "explore_missing",
      "Discovery pollutes main context",
      "Attach the read-only Explore subagent (skips CLAUDE.md & git status) so raw search dumps stay out of the main session.",
      effectivePermission,
    );
  }

  return makeConsequence(
    "healthy",
    "All active configuration invariants satisfied",
    `Effective permission for ${config.sampleToolCall}: ${effectivePermission}.`,
    effectivePermission,
  );
}

// ---------------------------------------------------------------------------
// init / reduce
// ---------------------------------------------------------------------------

function settingsFromPreset(config: ClaudeConfigCascadeConfig, presetId: string): CascadeSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  const merged: CascadeSettings = { ...config.defaultSettings };
  if (!preset) return merged;
  for (const field of CASCADE_SETTING_FIELDS) {
    const override = preset[field];
    if (override !== undefined) {
      (merged as Record<string, unknown>)[field] = override;
    }
  }
  return merged;
}

function recordAction(
  state: ClaudeConfigCascadeState,
  type: string,
  atMs: number | undefined,
  target?: string,
): readonly CascadeRecordedAction[] {
  const previous = state.recentActions[state.recentActions.length - 1];
  const entry: CascadeRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? previous?.atMs ?? 0,
  };
  return [...state.recentActions, entry].slice(-MAX_RECENT_ACTIONS);
}

function init(
  config: ClaudeConfigCascadeConfig,
  presetId: string = RESET_PRESET_ID,
): ClaudeConfigCascadeState {
  const resolvedId = config.presets[presetId] ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: resolvedId === RESET_PRESET_ID ? config.initialStepIndex : (preset?.stepIndex ?? 0),
    settings: settingsFromPreset(config, resolvedId),
    selectedFilePath: config.candidateFiles[0] ?? null,
    activePreset: resolvedId,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function loadPresetState(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
  presetId: string,
): ClaudeConfigCascadeState {
  const fresh = init(config, presetId);
  return {
    ...fresh,
    simplerViewActive: state.simplerViewActive,
    recentActions: state.recentActions,
  };
}

function reduce(
  state: ClaudeConfigCascadeState,
  action: ClaudeConfigCascadeAction,
  config: ClaudeConfigCascadeConfig,
): ClaudeConfigCascadeState {
  const atMs = action.atMs;
  switch (action.type) {
    case "next":
      return {
        ...state,
        stepIndex: clampStep(config, state.stepIndex + 1),
        playing: state.playing && state.stepIndex + 1 < lastStepIndex(config),
        recentActions: recordAction(state, "next", atMs),
      };
    case "prev":
      return {
        ...state,
        stepIndex: clampStep(config, state.stepIndex - 1),
        playing: false,
        recentActions: recordAction(state, "prev", atMs),
      };
    case "setStep":
      return {
        ...state,
        stepIndex: clampStep(config, action.stepIndex),
        playing: false,
        recentActions: recordAction(state, "setStep", atMs, String(action.stepIndex)),
      };
    case "play": {
      const atEnd = state.stepIndex >= lastStepIndex(config);
      return {
        ...state,
        stepIndex: atEnd ? 0 : state.stepIndex,
        playing: true,
        recentActions: recordAction(state, "play", atMs),
      };
    }
    case "pause":
      return { ...state, playing: false, recentActions: recordAction(state, "pause", atMs) };
    case "tick": {
      if (!state.playing) return state;
      const stepIndex = clampStep(config, state.stepIndex + 1);
      return { ...state, stepIndex, playing: stepIndex < lastStepIndex(config) };
    }
    case "reset":
      return loadPresetState(state, config, RESET_PRESET_ID);
    case "loadPreset":
      if (!config.presets[action.presetId]) return state;
      return {
        ...loadPresetState(state, config, action.presetId),
        recentActions: recordAction(state, "loadPreset", atMs, action.presetId),
      };
    case "selectFile":
      return {
        ...state,
        selectedFilePath: action.filePath,
        recentActions: recordAction(state, "selectFile", atMs, action.filePath),
      };
    case "setSetting": {
      const candidate = CascadeSettingsSchema.safeParse({
        ...state.settings,
        [action.field]: action.value,
      });
      if (!candidate.success) return state;
      return {
        ...state,
        settings: candidate.data,
        activePreset: null,
        recentActions: recordAction(
          state,
          "setSetting",
          atMs,
          `${action.field}=${String(action.value)}`,
        ),
      };
    }
    case "highlight":
      return {
        ...state,
        focusTarget: { kind: "node", id: action.nodeId },
        recentActions: recordAction(state, "highlight", atMs, action.nodeId),
      };
    case "focusLines": {
      const id = `${action.fileId}:${action.startLine}-${action.endLine}`;
      return {
        ...state,
        focusTarget: { kind: "lines", id },
        recentActions: recordAction(state, "focusLines", atMs, id),
      };
    }
    case "clearFocus":
      return { ...state, focusTarget: null };
    case "setSimplerView":
      return {
        ...state,
        simplerViewActive: action.active,
        recentActions: recordAction(state, "setSimplerView", atMs, String(action.active)),
      };
    default:
      return state;
  }
}

// ---------------------------------------------------------------------------
// Tutor command boundary
// ---------------------------------------------------------------------------

function reject(
  state: ClaudeConfigCascadeState,
  reason: string,
): TutorCommandResult<ClaudeConfigCascadeState> {
  return { nextState: state, label: "Rejected Tutor command", applied: false, reason };
}

function parsePatch(
  patch: Record<string, string | number | boolean | null>,
): { ok: true; value: Partial<CascadeSettings> } | { ok: false; reason: string } {
  const value: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(patch)) {
    if (!(CASCADE_SETTING_FIELDS as readonly string[]).includes(key)) {
      return { ok: false, reason: `Unknown config field "${key}"` };
    }
    const field = key as CascadeSettingField;
    const parsed = CascadeSettingsSchema.shape[field].safeParse(raw);
    if (!parsed.success) {
      return { ok: false, reason: `Invalid value for ${key}` };
    }
    value[key] = parsed.data;
  }
  return { ok: true, value: value as Partial<CascadeSettings> };
}

function applyTutorCommand(
  state: ClaudeConfigCascadeState,
  rawCommand: TutorWidgetCommand,
  config: ClaudeConfigCascadeConfig,
): TutorCommandResult<ClaudeConfigCascadeState> {
  const validated = TutorWidgetCommandSchema.safeParse(rawCommand);
  if (!validated.success) {
    return reject(state, "Command is not on the allowlist or failed validation");
  }
  const command = validated.data;
  const targets = listValidTargets(config);

  switch (command.type) {
    case "highlightNode":
      if (!targets.nodeIds.includes(command.nodeId)) {
        return reject(state, `Unknown node "${command.nodeId}"`);
      }
      return {
        nextState: reduce(state, { type: "highlight", nodeId: command.nodeId }, config),
        label: `Highlighted ${getNodeLabel(config, command.nodeId)}`,
        applied: true,
      };
    case "focusLineRange": {
      const file = config.files.find((f) => f.fileId === command.fileId);
      if (!file) return reject(state, `Unknown file "${command.fileId}"`);
      if (command.endLine > file.lines.length) {
        return reject(state, `Line range exceeds ${file.filename} (${file.lines.length} lines)`);
      }
      return {
        nextState: reduce(
          state,
          {
            type: "focusLines",
            fileId: command.fileId,
            startLine: command.startLine,
            endLine: command.endLine,
          },
          config,
        ),
        label: `Focused ${file.filename} lines ${command.startLine}-${command.endLine}`,
        applied: true,
      };
    }
    case "loadPreset":
      if (!targets.presetIds.includes(command.presetId)) {
        return reject(state, `Unknown preset "${command.presetId}"`);
      }
      return {
        nextState: reduce(state, { type: "loadPreset", presetId: command.presetId }, config),
        label: `Loaded preset ${command.presetId}`,
        applied: true,
      };
    case "setStep":
      if (command.stepIndex > targets.maxStepIndex) {
        return reject(state, `Step ${command.stepIndex} out of range 0..${targets.maxStepIndex}`);
      }
      return {
        nextState: reduce(state, { type: "setStep", stepIndex: command.stepIndex }, config),
        label: `Jumped to step ${command.stepIndex + 1}`,
        applied: true,
      };
    case "showSimplerView":
      return {
        nextState: reduce(state, { type: "setSimplerView", active: command.active }, config),
        label: command.active ? "Switched to the Simpler View" : "Returned to the full view",
        applied: true,
      };
    case "applyConfigPatch": {
      const parsed = parsePatch(command.patch);
      if (!parsed.ok) return reject(state, parsed.reason);
      let next = state;
      for (const [field, value] of Object.entries(parsed.value) as [
        CascadeSettingField,
        CascadeSettings[CascadeSettingField],
      ][]) {
        next = reduce(next, { type: "setSetting", field, value }, config);
      }
      return {
        nextState: next,
        label: `Changed ${Object.keys(parsed.value).join(", ")}`,
        applied: true,
      };
    }
    default:
      return reject(state, "Unsupported command");
  }
}

// ---------------------------------------------------------------------------
// Tutor snapshot, goal evaluation, a11y
// ---------------------------------------------------------------------------

function currentStep(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): CascadeStep {
  const step = config.steps[clampStep(config, state.stepIndex)];
  if (!step) throw new Error("claude-config-cascade: empty steps");
  return step;
}

function diffFromInitial(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): WidgetStateSnapshot["diffFromInitial"] {
  const initial = init(config, RESET_PRESET_ID);
  const diff: { field: string; from: string; to: string }[] = [];
  for (const field of config.activeInvariantFields) {
    if (state.settings[field] !== initial.settings[field]) {
      diff.push({
        field,
        from: String(initial.settings[field]),
        to: String(state.settings[field]),
      });
    }
  }
  if (state.stepIndex !== initial.stepIndex) {
    diff.push({
      field: "step",
      from: String(initial.stepIndex + 1),
      to: String(state.stepIndex + 1),
    });
  }
  return diff;
}

function serializeForTutor(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
  mode: WidgetMode,
): WidgetStateSnapshot {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const invariants = getBrokenInvariants(state, config);

  let snapshot: WidgetStateSnapshot = {
    widgetId: config.widgetId,
    engineKind: "claude-config-cascade",
    mode,
    stepIndex: state.stepIndex,
    totalSteps: config.steps.length,
    activePreset: state.activePreset,
    simplerViewActive: state.simplerViewActive,
    summary:
      `${config.scenarioMode} · step ${state.stepIndex + 1}: ${step.title} — ${outcome.headline}`.slice(
        0,
        200,
      ),
    metrics: {
      mode: config.scenarioMode,
      permission: outcome.effectivePermission,
      healthy: outcome.healthy,
      brokenCount: invariants.length,
    },
    brokenInvariants: invariants,
    diffFromInitial: diffFromInitial(state, config),
    ...(state.focusTarget
      ? { focusTarget: { kind: state.focusTarget.kind, id: state.focusTarget.id } }
      : {}),
    recentActions: state.recentActions.slice(-MAX_RECENT_ACTIONS).map((a) => ({
      type: a.type,
      ...(a.target ? { target: a.target } : {}),
      atMs: a.atMs,
    })),
    tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
  };

  while (estimateSnapshotTokens(snapshot) > MAX_TUTOR_SNAPSHOT_TOKENS) {
    if (snapshot.recentActions.length > 2) {
      snapshot = { ...snapshot, recentActions: snapshot.recentActions.slice(1) };
    } else if (snapshot.diffFromInitial.length > 2) {
      snapshot = { ...snapshot, diffFromInitial: snapshot.diffFromInitial.slice(0, -1) };
    } else if (snapshot.brokenInvariants.length > 2) {
      snapshot = { ...snapshot, brokenInvariants: snapshot.brokenInvariants.slice(0, -1) };
    } else if (snapshot.summary.length > 80) {
      snapshot = { ...snapshot, summary: snapshot.summary.slice(0, 80) };
    } else if (snapshot.recentActions.length > 0) {
      snapshot = { ...snapshot, recentActions: snapshot.recentActions.slice(1) };
    } else {
      break;
    }
  }
  return snapshot;
}

function evaluateGoal(
  state: ClaudeConfigCascadeState,
  goalSpec: BreakFixGoalSpec,
  _config: ClaudeConfigCascadeConfig,
): GoalEvaluationResult {
  const diagnostics: string[] = [];
  let passedChecks = 0;
  for (const check of goalSpec.checks) {
    const actual = check.field
      ? (state.settings as unknown as Record<string, unknown>)[check.field]
      : undefined;
    if (actual === check.expected) {
      passedChecks += 1;
    } else {
      diagnostics.push(
        `${check.code}: ${check.description} (found ${String(actual)}, expected ${String(check.expected)})`,
      );
    }
  }
  const total = goalSpec.checks.length;
  return {
    passed: diagnostics.length === 0,
    score: total === 0 ? 0 : passedChecks / total,
    diagnostics,
  };
}

function describeForA11y(
  state: ClaudeConfigCascadeState,
  config: ClaudeConfigCascadeConfig,
): string {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const broken = getBrokenInvariants(state, config).length;
  const health =
    broken === 0
      ? "All active configuration invariants are healthy."
      : `${broken} configuration invariant${broken === 1 ? " is" : "s are"} broken.`;
  return [
    `Claude Config Cascade, ${config.scenarioLabel}.`,
    `Step ${state.stepIndex + 1} of ${config.steps.length}: ${step.title}.`,
    `Effective permission: ${outcome.effectivePermission}.`,
    `Consequence: ${outcome.headline}.`,
    health,
  ].join(" ");
}

function listValidTargets(config: ClaudeConfigCascadeConfig): WidgetValidTargets {
  return {
    nodeIds: config.nodes.map((n) => n.id),
    fileIds: config.files.map((f) => f.fileId),
    presetIds: Object.keys(config.presets),
    maxStepIndex: lastStepIndex(config),
  };
}

export interface ClaudeConfigCascadeEngine
  extends WidgetEngine<
    ClaudeConfigCascadeConfig,
    ClaudeConfigCascadeState,
    ClaudeConfigCascadeAction
  > {
  describeConsequence(
    state: ClaudeConfigCascadeState,
    config: ClaudeConfigCascadeConfig,
  ): CascadeConsequence;
  getBrokenInvariants(
    state: ClaudeConfigCascadeState,
    config: ClaudeConfigCascadeConfig,
  ): { code: string; targetId?: string; message: string }[];
  evaluateRules(
    state: ClaudeConfigCascadeState,
    config: ClaudeConfigCascadeConfig,
  ): EvaluatedRuleMatch[];
}

export const engine: ClaudeConfigCascadeEngine = {
  kind: "claude-config-cascade",
  configSchema: ClaudeConfigCascadeConfigSchema,
  commandSchema: TutorWidgetCommandSchema,
  init,
  reduce,
  applyTutorCommand,
  serializeForTutor,
  evaluateGoal,
  describeForA11y,
  listValidTargets,
  describeConsequence,
  getBrokenInvariants,
  evaluateRules,
};
