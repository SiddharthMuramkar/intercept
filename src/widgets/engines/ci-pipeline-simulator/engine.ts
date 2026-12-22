/**
 * ci-pipeline-simulator — pure deterministic Widget engine (ADR-0001).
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
  CI_SETTING_FIELDS,
  type CiConsequence,
  type CiConsequenceStatus,
  type CiPipelineSimulatorAction,
  type CiPipelineSimulatorConfig,
  CiPipelineSimulatorConfigSchema,
  type CiPipelineSimulatorState,
  type CiRecordedAction,
  type CiSettingField,
  type CiSettings,
  CiSettingsSchema,
  type CiStep,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

const REVIEW_SCHEMA_SNIPPET =
  '\'{"type":"object","properties":{"findings":{"type":"array"}},"required":["findings"]}\'';

export function getNodeLabel(config: CiPipelineSimulatorConfig, nodeId: string): string {
  return config.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

function lastStepIndex(config: CiPipelineSimulatorConfig): number {
  return config.steps.length - 1;
}

function clampStep(config: CiPipelineSimulatorConfig, index: number): number {
  return Math.max(0, Math.min(lastStepIndex(config), index));
}

export function buildCliCommand(settings: CiSettings): string {
  const parts: string[] = ["claude"];
  if (settings.bareMode) parts.push("--bare");
  if (settings.printMode) parts.push("-p");
  const prompt = settings.reviewMdEnabled
    ? '"Review PR diff using REVIEW.md guidelines"'
    : '"Review PR diff for issues"';
  parts.push(prompt);
  if (settings.systemPromptFlag === "append") {
    parts.push('--append-system-prompt "Focus on regressions and security."');
  } else if (settings.systemPromptFlag === "replace") {
    parts.push('--system-prompt "You are a code reviewer."');
  }
  if (settings.outputFormat !== "text") {
    parts.push(`--output-format ${settings.outputFormat}`);
  }
  if (settings.jsonSchemaEnabled) {
    parts.push(`--json-schema ${REVIEW_SCHEMA_SNIPPET}`);
  }
  if (settings.allowedToolsConfigured) {
    parts.push('--allowedTools "Read,Grep,Glob"');
  }
  parts.push(`--permission-mode ${settings.permissionMode}`);
  if (settings.maxTurns > 0) {
    parts.push(`--max-turns ${settings.maxTurns}`);
  }
  if (settings.maxBudgetUsd > 0) {
    parts.push(`--max-budget-usd ${settings.maxBudgetUsd.toFixed(2)}`);
  }
  const cmd = parts.join(" ");
  if (settings.outputFormat === "json" && settings.checksIsError) {
    return `${cmd} | jq -e 'if .is_error then error(.result) else .structured_output end'`;
  }
  return cmd;
}

export function buildGitHubActionSnippet(settings: CiSettings): string {
  const lines = [
    "- uses: anthropics/claude-code-action@v1",
    "  with:",
    `    prompt: "${settings.reviewMdEnabled ? "Review this PR following REVIEW.md" : "Review this PR"}${settings.dedupPriorFindings ? " and skip already-reported findings" : ""}"`,
    `    claude_args: "--permission-mode ${settings.permissionMode}${settings.maxTurns > 0 ? ` --max-turns ${settings.maxTurns}` : ""}${settings.maxBudgetUsd > 0 ? ` --max-budget-usd ${settings.maxBudgetUsd.toFixed(2)}` : ""}"`,
  ];
  if (settings.githubTokenOverride) {
    // biome-ignore lint/suspicious/noTemplateCurlyInString: literal GitHub Actions expression
    lines.push("    github_token: ${{ secrets.GITHUB_TOKEN }} # blocks downstream CI runs!");
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Invariants & deterministic consequence readout
// ---------------------------------------------------------------------------

function findStageNode(
  config: CiPipelineSimulatorConfig,
  stage: CiPipelineSimulatorConfig["nodes"][number]["stage"],
): string | undefined {
  return config.nodes.find((n) => n.stage === stage)?.id ?? config.nodes[0]?.id;
}

function getBrokenInvariants(
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
): { code: string; targetId?: string; message: string }[] {
  const s = state.settings;
  const issues: { code: string; targetId?: string; message: string }[] = [];
  const push = (
    code: string,
    stage: CiPipelineSimulatorConfig["nodes"][number]["stage"],
    message: string,
  ) => {
    const targetId = findStageNode(config, stage);
    issues.push({ code, ...(targetId ? { targetId } : {}), message });
  };

  if (!s.printMode) {
    push("PRINT_MODE", "cli", "Missing -p/--print causes unattended CI to hang on stdin");
  }
  if (config.requiresSettingsHooks && s.bareMode) {
    push("BARE_HOOKS_CONFLICT", "cli", "--bare skips --settings and --plugin-dir hooks");
  }
  if (s.permissionMode === "bypassPermissions") {
    push(
      "UNSAFE_PERMISSIONS",
      "guardrails",
      "bypassPermissions is refused as root and unsafe outside isolated containers",
    );
  }
  if (s.maxTurns <= 0) {
    push("MAX_TURNS_CAP", "guardrails", "No --max-turns cap risks runaway CI loops");
  }
  if (s.maxBudgetUsd <= 0) {
    push("MAX_BUDGET_CAP", "guardrails", "No --max-budget-usd cap leaves CI spend unbounded");
  }
  if (config.preserveDefaultSystemPrompt && s.systemPromptFlag === "replace") {
    push(
      "APPEND_SYSTEM_PROMPT",
      "prompt",
      "--system-prompt drops built-in defaults and git status; use --append-system-prompt",
    );
  }
  if (!s.reviewMdEnabled) {
    push("REVIEW_MD", "prompt", "No REVIEW.md scoping code-review rules separately from CLAUDE.md");
  }
  if (s.outputFormat !== "json" || !s.jsonSchemaEnabled) {
    push("JSON_SCHEMA", "output", "Pair --output-format json with --json-schema for parsing");
  }
  if (s.outputFormat === "json" && !s.checksIsError) {
    push("CHECK_IS_ERROR", "output", "Check .is_error in jq (API errors can keep subtype=success)");
  }
  if (!s.independentSession) {
    push("INDEPENDENT_REVIEW", "dedup", "Authoring session reviewing its own diff misses bugs");
  }
  if (!s.dedupPriorFindings) {
    push("DEDUP_FINDINGS", "dedup", "Missing prior findings causes duplicate PR comments");
  }
  if (s.githubTokenOverride) {
    push(
      "GITHUB_APP_TOKEN",
      "trigger",
      "Passing GITHUB_TOKEN stops downstream CI workflows on Claude commits",
    );
  }
  return issues;
}

function makeConsequence(
  status: CiConsequenceStatus,
  headline: string,
  detail: string,
): CiConsequence {
  return {
    status,
    headline,
    detail,
    healthy: status === "healthy",
  };
}

function describeConsequence(
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
): CiConsequence {
  const s = state.settings;
  if (!s.printMode) {
    return makeConsequence(
      "ci_hang_interactive",
      "CI job hangs waiting for interactive input",
      "Always pass -p/--print in CI pipelines so Claude runs headlessly and exits on completion.",
    );
  }
  if (config.requiresSettingsHooks && s.bareMode) {
    return makeConsequence(
      "bare_hooks_conflict",
      "--bare skips --settings hooks and OAuth",
      "--bare disables auto-discovery AND ignores hooks passed via --settings/--plugin-dir. Use explicit API auth without --bare when hooks are required.",
    );
  }
  if (s.permissionMode === "bypassPermissions") {
    return makeConsequence(
      "bypass_permissions_unsafe",
      "bypassPermissions widens CI blast radius",
      "Prefer --permission-mode dontAsk with explicit --allowedTools for least-privilege CI runs.",
    );
  }
  if (s.maxTurns <= 0) {
    return makeConsequence(
      "unbounded_turns",
      "Runaway loop hazard — --max-turns omitted",
      "Print mode has no default turn limit. Always configure --max-turns in unattended pipelines.",
    );
  }
  if (s.maxBudgetUsd <= 0) {
    return makeConsequence(
      "unbounded_budget",
      "Unbounded spend — --max-budget-usd omitted",
      "Set --max-budget-usd with headroom (it is a client-side estimate cap that stops runaway spend).",
    );
  }
  if (config.preserveDefaultSystemPrompt && s.systemPromptFlag === "replace") {
    return makeConsequence(
      "system_prompt_dropped_defaults",
      "--system-prompt replaced built-in defaults",
      "--system-prompt drops default guidance and git status. Use --append-system-prompt to layer rules safely.",
    );
  }
  if (!s.reviewMdEnabled) {
    return makeConsequence(
      "missing_review_md",
      "PR review guidance missing REVIEW.md",
      "Keep PR review-specific rules in REVIEW.md rather than overloading general CLAUDE.md coding instructions.",
    );
  }
  if (s.outputFormat !== "json" || !s.jsonSchemaEnabled) {
    return makeConsequence(
      "missing_json_schema",
      "Unstructured CI output breaks automation",
      "Pair --output-format json with --json-schema to read deterministic .structured_output findings.",
    );
  }
  if (!s.checksIsError) {
    return makeConsequence(
      "missing_is_error_check",
      "Silent API failures bypass jq check",
      "An API error can set is_error: true while subtype remains 'success'. Always assert !is_error before consuming output.",
    );
  }
  if (!s.independentSession) {
    return makeConsequence(
      "biased_self_review",
      "Self-review shares authoring confirmation bias",
      "Invoke code review in a fresh independent session separate from the implementation context.",
    );
  }
  if (!s.dedupPriorFindings) {
    return makeConsequence(
      "duplicate_findings_risk",
      "Repeat CI runs duplicate prior PR comments",
      "Inject prior PR findings (or existing tests) so subsequent runs report only net-new issues.",
    );
  }
  if (s.githubTokenOverride) {
    return makeConsequence(
      "github_token_ci_block",
      "GITHUB_TOKEN suppresses downstream CI",
      "Omit github_token to use the Claude GitHub App token so pushes trigger follow-up CI checks.",
    );
  }
  return makeConsequence(
    "healthy",
    "Headless CI pipeline hardened for CCAR-F v1.2",
    `Bounded at ${s.maxTurns} turns / $${s.maxBudgetUsd.toFixed(2)} with structured output, REVIEW.md, and deduplicated independent review.`,
  );
}

// ---------------------------------------------------------------------------
// init / reduce
// ---------------------------------------------------------------------------

function settingsFromPreset(config: CiPipelineSimulatorConfig, presetId: string): CiSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  const merged: CiSettings = { ...config.defaultSettings };
  if (!preset) return merged;
  for (const field of CI_SETTING_FIELDS) {
    const override = preset[field];
    if (override !== undefined) {
      (merged as Record<string, unknown>)[field] = override;
    }
  }
  return merged;
}

function recordAction(
  state: CiPipelineSimulatorState,
  type: string,
  atMs: number | undefined,
  target?: string,
): readonly CiRecordedAction[] {
  const previous = state.recentActions[state.recentActions.length - 1];
  const entry: CiRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? previous?.atMs ?? 0,
  };
  return [...state.recentActions, entry].slice(-MAX_RECENT_ACTIONS);
}

function init(
  config: CiPipelineSimulatorConfig,
  presetId: string = RESET_PRESET_ID,
): CiPipelineSimulatorState {
  const resolvedId = config.presets[presetId] ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: resolvedId === RESET_PRESET_ID ? config.initialStepIndex : (preset?.stepIndex ?? 0),
    settings: settingsFromPreset(config, resolvedId),
    activeTab: "cli",
    activePreset: resolvedId,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function loadPresetState(
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
  presetId: string,
): CiPipelineSimulatorState {
  const fresh = init(config, presetId);
  return {
    ...fresh,
    activeTab: state.activeTab,
    simplerViewActive: state.simplerViewActive,
    recentActions: state.recentActions,
  };
}

function reduce(
  state: CiPipelineSimulatorState,
  action: CiPipelineSimulatorAction,
  config: CiPipelineSimulatorConfig,
): CiPipelineSimulatorState {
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
    case "setTab":
      return {
        ...state,
        activeTab: action.tab,
        recentActions: recordAction(state, "setTab", atMs, action.tab),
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
    case "setSetting": {
      const candidate = CiSettingsSchema.safeParse({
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
  state: CiPipelineSimulatorState,
  reason: string,
): TutorCommandResult<CiPipelineSimulatorState> {
  return { nextState: state, label: "Rejected Tutor command", applied: false, reason };
}

function parsePatch(
  patch: Record<string, string | number | boolean | null>,
): { ok: true; value: Partial<CiSettings> } | { ok: false; reason: string } {
  const value: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(patch)) {
    if (!(CI_SETTING_FIELDS as readonly string[]).includes(key)) {
      return { ok: false, reason: `Unknown config field "${key}"` };
    }
    const field = key as CiSettingField;
    const parsed = CiSettingsSchema.shape[field].safeParse(raw);
    if (!parsed.success) {
      return { ok: false, reason: `Invalid value for ${key}` };
    }
    value[key] = parsed.data;
  }
  return { ok: true, value: value as Partial<CiSettings> };
}

function applyTutorCommand(
  state: CiPipelineSimulatorState,
  rawCommand: TutorWidgetCommand,
  config: CiPipelineSimulatorConfig,
): TutorCommandResult<CiPipelineSimulatorState> {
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
        CiSettingField,
        CiSettings[CiSettingField],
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

function currentStep(state: CiPipelineSimulatorState, config: CiPipelineSimulatorConfig): CiStep {
  const step = config.steps[clampStep(config, state.stepIndex)];
  if (!step) throw new Error("ci-pipeline-simulator: empty steps");
  return step;
}

function diffFromInitial(
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
): WidgetStateSnapshot["diffFromInitial"] {
  const initial = init(config, RESET_PRESET_ID);
  const diff: { field: string; from: string; to: string }[] = [];
  for (const field of CI_SETTING_FIELDS) {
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
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
  mode: WidgetMode,
): WidgetStateSnapshot {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const invariants = getBrokenInvariants(state, config);

  let snapshot: WidgetStateSnapshot = {
    widgetId: config.widgetId,
    engineKind: "ci-pipeline-simulator",
    mode,
    stepIndex: state.stepIndex,
    totalSteps: config.steps.length,
    activePreset: state.activePreset,
    simplerViewActive: state.simplerViewActive,
    summary: `step ${state.stepIndex + 1}: ${step.title} — ${outcome.headline}`.slice(0, 200),
    metrics: {
      print: state.settings.printMode,
      bare: state.settings.bareMode,
      maxTurns: state.settings.maxTurns,
      maxBudgetUsd: state.settings.maxBudgetUsd,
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
  state: CiPipelineSimulatorState,
  goalSpec: BreakFixGoalSpec,
  _config: CiPipelineSimulatorConfig,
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
  state: CiPipelineSimulatorState,
  config: CiPipelineSimulatorConfig,
): string {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const broken = getBrokenInvariants(state, config).length;
  return [
    `CI Pipeline Simulator, ${config.scenarioLabel}.`,
    `Step ${state.stepIndex + 1} of ${config.steps.length}: ${step.title}.`,
    `Print mode: ${state.settings.printMode ? "on" : "off"}, max turns: ${state.settings.maxTurns}, max budget: $${state.settings.maxBudgetUsd.toFixed(2)}.`,
    `Consequence: ${outcome.headline}.`,
    broken === 0
      ? "All CI pipeline guardrails are healthy."
      : `${broken} CI pipeline guardrail${broken === 1 ? " is" : "s are"} broken.`,
  ].join(" ");
}

function listValidTargets(config: CiPipelineSimulatorConfig): WidgetValidTargets {
  return {
    nodeIds: config.nodes.map((n) => n.id),
    fileIds: config.files.map((f) => f.fileId),
    presetIds: Object.keys(config.presets),
    maxStepIndex: lastStepIndex(config),
  };
}

export interface CiPipelineSimulatorEngine
  extends WidgetEngine<
    CiPipelineSimulatorConfig,
    CiPipelineSimulatorState,
    CiPipelineSimulatorAction
  > {
  describeConsequence(
    state: CiPipelineSimulatorState,
    config: CiPipelineSimulatorConfig,
  ): CiConsequence;
  getBrokenInvariants(
    state: CiPipelineSimulatorState,
    config: CiPipelineSimulatorConfig,
  ): { code: string; targetId?: string; message: string }[];
}

export const engine: CiPipelineSimulatorEngine = {
  kind: "ci-pipeline-simulator",
  configSchema: CiPipelineSimulatorConfigSchema,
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
};
