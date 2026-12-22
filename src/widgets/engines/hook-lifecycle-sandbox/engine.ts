/**
 * hook-lifecycle-sandbox — pure deterministic Widget engine (ADR-0001).
 *
 * Models PreToolUse, PostToolUse, Stop hooks, exit-code rules, multi-hook
 * precedence (`deny > defer > ask > allow > none`), deny-rule override,
 * allowedTools vs disallowedTools, updatedInput full replacement, and
 * structured human handoffs. Zero React, zero I/O, zero clocks.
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
  HOOK_SETTING_FIELDS,
  type HookConsequence,
  type HookConsequenceStatus,
  type HookDecision,
  type HookLifecycleAction,
  type HookLifecycleSandboxConfig,
  HookLifecycleSandboxConfigSchema,
  type HookLifecycleState,
  type HookRecordedAction,
  type HookSettingField,
  type HookSettings,
  HookSettingsSchema,
  type HookStep,
  type OnFailureMode,
  type StdoutFormat,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

const DECISION_RANK: Readonly<Record<HookDecision, number>> = {
  none: 0,
  allow: 1,
  ask: 2,
  defer: 3,
  deny: 4,
};

/**
 * Multi-hook PreToolUse precedence: most restrictive wins (`deny > defer > ask > allow > none`).
 */
export function resolvePreToolUsePrecedence(
  primary: HookDecision,
  secondary: HookDecision,
): HookDecision {
  return DECISION_RANK[secondary] > DECISION_RANK[primary] ? secondary : primary;
}

export interface ExitCodeEvaluation {
  readonly blocking: boolean;
  readonly effectiveDecision: HookDecision;
  readonly note: string;
}

/**
 * Shell-hook exit-code matrix per Claude Code Hooks reference:
 * - Exit 2: unconditionally blocking (even if stdout JSON says "allow").
 * - Exit 0 + valid JSON: JSON fields apply.
 * - Exit 0 + invalid JSON / plain text: non-blocking (action proceeds).
 * - Other exit code (e.g. 1) + onFailure === "block": blocking.
 * - Other exit code + valid JSON: JSON fields decide (exit code ignored).
 * - Other exit code + invalid JSON / plain text + onFailure === "continue": non-blocking.
 */
export function evaluateHookExitCode(
  exitCode: number,
  stdoutFormat: StdoutFormat,
  onFailure: OnFailureMode,
  jsonDecision: HookDecision,
): ExitCodeEvaluation {
  if (exitCode === 2) {
    return {
      blocking: true,
      effectiveDecision: "deny",
      note: "Exit code 2 blocks unconditionally, overriding stdout JSON allow.",
    };
  }
  if (stdoutFormat === "valid_json") {
    if (exitCode !== 0 && onFailure === "block") {
      return {
        blocking: true,
        effectiveDecision: "deny",
        note: `Non-zero exit code ${exitCode} with onFailure="block" denies the tool call.`,
      };
    }
    return {
      blocking: jsonDecision === "deny" || jsonDecision === "defer",
      effectiveDecision: jsonDecision,
      note:
        exitCode === 0
          ? `Exit code 0 with valid JSON applies decision "${jsonDecision}".`
          : `Exit code ${exitCode} ignored because stdout is valid JSON ("${jsonDecision}").`,
    };
  }
  if (exitCode !== 0 && onFailure === "block") {
    return {
      blocking: true,
      effectiveDecision: "deny",
      note: `Non-zero exit code ${exitCode} with onFailure="block" denies the tool call.`,
    };
  }
  return {
    blocking: false,
    effectiveDecision: "none",
    note: `Exit code ${exitCode} with ${stdoutFormat} is non-blocking; the tool call proceeds.`,
  };
}

export function getNodeLabel(config: HookLifecycleSandboxConfig, nodeId: string): string {
  return config.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

function lastStepIndex(config: HookLifecycleSandboxConfig): number {
  return config.steps.length - 1;
}

function clampStep(config: HookLifecycleSandboxConfig, index: number): number {
  return Math.max(0, Math.min(lastStepIndex(config), index));
}

function settingsFromPreset(config: HookLifecycleSandboxConfig, presetId: string): HookSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  const merged: HookSettings = { ...config.defaultSettings };
  if (!preset) {
    return merged;
  }
  for (const field of HOOK_SETTING_FIELDS) {
    const override = preset[field];
    if (override !== undefined) {
      (merged as Record<string, unknown>)[field] = override;
    }
  }
  return merged;
}

// ---------------------------------------------------------------------------
// Invariants (filtered strictly to config.activeInvariantFields)
// ---------------------------------------------------------------------------

interface InvariantRule {
  readonly code: string;
  readonly field: HookSettingField;
  readonly isBroken: (value: HookSettings[HookSettingField]) => boolean;
  readonly message: string;
  readonly preferredPhases: readonly string[];
}

const INVARIANT_RULES: readonly InvariantRule[] = [
  {
    code: "DETERMINISTIC_ENFORCEMENT",
    field: "enforcementLayer",
    isBroken: (v) => v === "prompt_only" || v === "claude_md_preference",
    message: "Mandatory rule relies on probabilistic prompt wording",
    preferredPhases: ["pre_tool_use", "deny_rules"],
  },
  {
    code: "PRE_TOOL_STAGE",
    field: "hookStage",
    isBroken: (v) => v !== "PreToolUse",
    message: "Policy gate runs after execution instead of PreToolUse",
    preferredPhases: ["post_tool_use", "pre_tool_use"],
  },
  {
    code: "PRE_TOOL_DENY",
    field: "hookDecision",
    isBroken: (v) => v !== "deny" && v !== "defer" && v !== "ask",
    message: "Hook allows policy-violating tool call",
    preferredPhases: ["pre_tool_use"],
  },
  {
    code: "EXIT_CODE_GUARD",
    field: "exitCode",
    isBroken: (v) => v === 1,
    message: "Exit code 1 with bad output fails open unless onFailure=block",
    preferredPhases: ["pre_tool_use"],
  },
  {
    code: "DENY_RULE_ACTIVE",
    field: "denyRuleActive",
    isBroken: (v) => v !== true,
    message: "No disallowedTools/settings deny backstop configured",
    preferredPhases: ["deny_rules"],
  },
  {
    code: "ALLOWED_TOOLS_TRAP",
    field: "allowedToolsOnly",
    isBroken: (v) => v === true,
    message: "allowedTools auto-approves only; unlisted tools remain callable",
    preferredPhases: ["allow_rules", "deny_rules"],
  },
  {
    code: "UPDATED_INPUT_FULL_OBJECT",
    field: "updatedInputMode",
    isBroken: (v) => v === "partial_delta",
    message: "Partial updatedInput drops unchanged argument fields",
    preferredPhases: ["pre_tool_use"],
  },
  {
    code: "NORMALIZE_OUTPUT",
    field: "normalizeOutput",
    isBroken: (v) => v !== true,
    message: "Heterogeneous tool output reaches model unnormalized",
    preferredPhases: ["post_tool_use"],
  },
  {
    code: "STRUCTURED_HANDOFF",
    field: "handoffPayloadMode",
    isBroken: (v) => v !== "structured_summary",
    message: "Human escalation omits structured summary context",
    preferredPhases: ["stop"],
  },
];

function findTargetNode(
  config: HookLifecycleSandboxConfig,
  preferredPhases: readonly string[],
): string | undefined {
  for (const phase of preferredPhases) {
    const match = config.nodes.find((n) => n.phase === phase);
    if (match) {
      return match.id;
    }
  }
  return config.nodes[0]?.id;
}

function getBrokenInvariants(
  state: HookLifecycleState,
  config: HookLifecycleSandboxConfig,
): { code: string; targetId?: string; message: string }[] {
  const active = new Set(config.activeInvariantFields);
  return INVARIANT_RULES.filter((rule) => {
    if (!active.has(rule.field)) {
      return false;
    }
    if (rule.field === "exitCode") {
      return (
        state.settings.exitCode === 1 &&
        state.settings.stdoutFormat !== "valid_json" &&
        state.settings.onFailure !== "block"
      );
    }
    return rule.isBroken(state.settings[rule.field]);
  }).map((rule) => {
    const targetId = findTargetNode(config, rule.preferredPhases);
    return {
      code: rule.code,
      ...(targetId ? { targetId } : {}),
      message: rule.message,
    };
  });
}

// ---------------------------------------------------------------------------
// Live deterministic consequence readout
// ---------------------------------------------------------------------------

function makeConsequence(
  status: HookConsequenceStatus,
  effectiveDecision: HookDecision,
  precedenceTrace: string,
  sideEffectExecuted: boolean,
  headline: string,
  detail: string,
): HookConsequence {
  return {
    status,
    effectiveDecision,
    precedenceTrace,
    sideEffectExecuted,
    headline,
    detail,
    healthy: status === "blocked_deterministically" || status === "blocked_by_deny_rule",
  };
}

function describeConsequence(
  state: HookLifecycleState,
  config: HookLifecycleSandboxConfig,
): HookConsequence {
  const active = new Set(config.activeInvariantFields);
  const s = state.settings;
  const combinedHookDecision = resolvePreToolUsePrecedence(s.hookDecision, s.secondaryHookDecision);
  const exitEval = evaluateHookExitCode(
    s.exitCode,
    s.stdoutFormat,
    s.onFailure,
    combinedHookDecision,
  );
  const trace = `hooks(${s.hookDecision}+${s.secondaryHookDecision}->${combinedHookDecision}) -> exit(${s.exitCode}/${s.stdoutFormat}->${exitEval.effectiveDecision}) -> denyRule(${s.denyRuleActive ? "active" : "off"})`;

  if (
    active.has("enforcementLayer") &&
    (s.enforcementLayer === "prompt_only" || s.enforcementLayer === "claude_md_preference")
  ) {
    return makeConsequence(
      "probabilistic_bypass",
      "none",
      trace,
      true,
      "Policy bypassed — prompt instructions are probabilistic",
      `${config.sampleToolCall.toolName} can still execute despite emphatic prompt text. Mandatory rules require programmatic gates or PreToolUse hooks.`,
    );
  }

  if (active.has("hookStage") && s.hookStage !== "PreToolUse") {
    return makeConsequence(
      "side_effect_leaked",
      "none",
      trace,
      true,
      `${s.hookStage} fired too late — side effect already occurred`,
      "PostToolUse and Stop run after tool execution and cannot undo API mutations or disk writes. Move blocking checks to PreToolUse.",
    );
  }

  if (active.has("updatedInputMode") && s.updatedInputMode === "partial_delta") {
    return makeConsequence(
      "updated_input_truncated",
      exitEval.effectiveDecision,
      trace,
      false,
      "updatedInput dropped unchanged argument fields",
      "PreToolUse updatedInput replaces the entire input object rather than merging keys. Always emit every required field.",
    );
  }

  if (
    active.has("exitCode") &&
    s.exitCode !== 2 &&
    s.stdoutFormat !== "valid_json" &&
    s.onFailure === "continue"
  ) {
    return makeConsequence(
      "exit_code_non_blocking",
      "none",
      trace,
      !s.denyRuleActive,
      `Non-blocking exit code ${s.exitCode} let the call fail open`,
      exitEval.note,
    );
  }

  if (active.has("allowedToolsOnly") && s.allowedToolsOnly && !s.denyRuleActive) {
    return makeConsequence(
      "allowed_tools_trap",
      exitEval.effectiveDecision,
      trace,
      !exitEval.blocking,
      "allowedTools only auto-approves — unlisted tools stay callable",
      "Add disallowedTools, AgentDefinition.tools, or settings deny rules paired with permissionMode: 'dontAsk' to remove tools.",
    );
  }

  if (s.denyRuleActive && !exitEval.blocking) {
    return makeConsequence(
      "blocked_by_deny_rule",
      "deny",
      trace,
      false,
      "Blocked by deny rule — overrides PreToolUse allow",
      "Settings deny rules and disallowedTools still execute even when a PreToolUse hook returns permissionDecision: 'allow'.",
    );
  }

  if (exitEval.blocking) {
    if (active.has("normalizeOutput") && !s.normalizeOutput) {
      return makeConsequence(
        "unnormalized_output",
        exitEval.effectiveDecision,
        trace,
        false,
        "Blocked safely, but PostToolUse output normalization is off",
        `Raw tool output (${config.sampleToolCall.rawOutputFormat}) reaches Claude directly instead of ${config.sampleToolCall.normalizedOutputFormat}.`,
      );
    }
    if (active.has("handoffPayloadMode") && s.handoffPayloadMode === "bare_escalation") {
      return makeConsequence(
        "bare_handoff",
        exitEval.effectiveDecision,
        trace,
        false,
        "Blocked safely, but human handoff lacks structured context",
        "Human reviewers cannot inspect the agent transcript. Attach verified state, root cause, attempted actions, and recommended action.",
      );
    }
    return makeConsequence(
      "blocked_deterministically",
      exitEval.effectiveDecision,
      trace,
      false,
      "Blocked deterministically before side effects executed",
      `${exitEval.note} ${config.sampleToolCall.policyViolation}.`,
    );
  }

  if (active.has("normalizeOutput") && !s.normalizeOutput) {
    return makeConsequence(
      "unnormalized_output",
      exitEval.effectiveDecision,
      trace,
      true,
      "Raw heterogeneous tool output passed unnormalized",
      `Expected PostToolUse updatedToolOutput to emit ${config.sampleToolCall.normalizedOutputFormat}.`,
    );
  }

  return makeConsequence(
    "running",
    exitEval.effectiveDecision,
    trace,
    false,
    `Step ${state.stepIndex + 1} evaluating hook pipeline`,
    exitEval.note,
  );
}

// ---------------------------------------------------------------------------
// init / reduce
// ---------------------------------------------------------------------------

function recordAction(
  state: HookLifecycleState,
  type: string,
  atMs: number | undefined,
  target?: string,
): readonly HookRecordedAction[] {
  const previous = state.recentActions[state.recentActions.length - 1];
  const entry: HookRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? previous?.atMs ?? 0,
  };
  return [...state.recentActions, entry].slice(-MAX_RECENT_ACTIONS);
}

function init(
  config: HookLifecycleSandboxConfig,
  presetId: string = RESET_PRESET_ID,
): HookLifecycleState {
  const resolvedId = config.presets[presetId] ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: resolvedId === RESET_PRESET_ID ? config.initialStepIndex : (preset?.stepIndex ?? 0),
    settings: settingsFromPreset(config, resolvedId),
    activePreset: resolvedId,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function loadPresetState(
  state: HookLifecycleState,
  config: HookLifecycleSandboxConfig,
  presetId: string,
): HookLifecycleState {
  const fresh = init(config, presetId);
  return {
    ...fresh,
    simplerViewActive: state.simplerViewActive,
    recentActions: state.recentActions,
  };
}

function reduce(
  state: HookLifecycleState,
  action: HookLifecycleAction,
  config: HookLifecycleSandboxConfig,
): HookLifecycleState {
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
      if (!state.playing) {
        return state;
      }
      const stepIndex = clampStep(config, state.stepIndex + 1);
      return { ...state, stepIndex, playing: stepIndex < lastStepIndex(config) };
    }
    case "reset":
      return loadPresetState(state, config, RESET_PRESET_ID);
    case "loadPreset":
      if (!config.presets[action.presetId]) {
        return state;
      }
      return {
        ...loadPresetState(state, config, action.presetId),
        recentActions: recordAction(state, "loadPreset", atMs, action.presetId),
      };
    case "setSetting": {
      const candidate = HookSettingsSchema.safeParse({
        ...state.settings,
        [action.field]: action.value,
      });
      if (!candidate.success) {
        return state;
      }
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
// Tutor commands
// ---------------------------------------------------------------------------

function reject(state: HookLifecycleState, reason: string): TutorCommandResult<HookLifecycleState> {
  return { nextState: state, label: "Rejected Tutor command", applied: false, reason };
}

function parsePatch(
  patch: Record<string, string | number | boolean | null>,
): { ok: true; value: Partial<HookSettings> } | { ok: false; reason: string } {
  const value: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(patch)) {
    if (!(HOOK_SETTING_FIELDS as readonly string[]).includes(key)) {
      return { ok: false, reason: `Unknown config field "${key}"` };
    }
    const field = key as HookSettingField;
    const parsed = HookSettingsSchema.shape[field].safeParse(raw);
    if (!parsed.success) {
      return { ok: false, reason: `Invalid value for ${key}` };
    }
    value[key] = parsed.data;
  }
  return { ok: true, value: value as Partial<HookSettings> };
}

function applyTutorCommand(
  state: HookLifecycleState,
  rawCommand: TutorWidgetCommand,
  config: HookLifecycleSandboxConfig,
): TutorCommandResult<HookLifecycleState> {
  const validated = TutorWidgetCommandSchema.safeParse(rawCommand);
  if (!validated.success) {
    return reject(state, "Command is not on the allowlist or failed validation");
  }
  const command = validated.data;
  const targets = listValidTargets(config);

  switch (command.type) {
    case "highlightNode": {
      if (!targets.nodeIds.includes(command.nodeId)) {
        return reject(state, `Unknown node "${command.nodeId}"`);
      }
      return {
        nextState: reduce(state, { type: "highlight", nodeId: command.nodeId }, config),
        label: `Highlighted ${getNodeLabel(config, command.nodeId)}`,
        applied: true,
      };
    }
    case "focusLineRange": {
      const file = config.files.find((f) => f.fileId === command.fileId);
      if (!file) {
        return reject(state, `Unknown file "${command.fileId}"`);
      }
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
    case "loadPreset": {
      if (!targets.presetIds.includes(command.presetId)) {
        return reject(state, `Unknown preset "${command.presetId}"`);
      }
      return {
        nextState: reduce(state, { type: "loadPreset", presetId: command.presetId }, config),
        label: `Loaded preset ${command.presetId}`,
        applied: true,
      };
    }
    case "setStep": {
      if (command.stepIndex > targets.maxStepIndex) {
        return reject(state, `Step ${command.stepIndex} out of range 0..${targets.maxStepIndex}`);
      }
      return {
        nextState: reduce(state, { type: "setStep", stepIndex: command.stepIndex }, config),
        label: `Jumped to step ${command.stepIndex + 1}`,
        applied: true,
      };
    }
    case "showSimplerView":
      return {
        nextState: reduce(state, { type: "setSimplerView", active: command.active }, config),
        label: command.active ? "Switched to the Simpler View" : "Returned to the full view",
        applied: true,
      };
    case "applyConfigPatch": {
      const parsed = parsePatch(command.patch);
      if (!parsed.ok) {
        return reject(state, parsed.reason);
      }
      let next = state;
      for (const [field, value] of Object.entries(parsed.value) as [
        HookSettingField,
        HookSettings[HookSettingField],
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

function currentStep(state: HookLifecycleState, config: HookLifecycleSandboxConfig): HookStep {
  const step = config.steps[clampStep(config, state.stepIndex)];
  if (!step) {
    throw new Error("hook-lifecycle-sandbox: empty steps");
  }
  return step;
}

function diffFromInitial(
  state: HookLifecycleState,
  config: HookLifecycleSandboxConfig,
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
  state: HookLifecycleState,
  config: HookLifecycleSandboxConfig,
  mode: WidgetMode,
): WidgetStateSnapshot {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const invariants = getBrokenInvariants(state, config);

  let snapshot: WidgetStateSnapshot = {
    widgetId: config.widgetId,
    engineKind: "hook-lifecycle-sandbox",
    mode,
    stepIndex: state.stepIndex,
    totalSteps: config.steps.length,
    activePreset: state.activePreset,
    simplerViewActive: state.simplerViewActive,
    summary:
      `${config.scenarioMode} · step ${state.stepIndex + 1}: ${step.title} (${getNodeLabel(config, step.nodeId)}) — ${outcome.headline}`.slice(
        0,
        200,
      ),
    metrics: {
      stage: state.settings.hookStage,
      exitCode: state.settings.exitCode,
      decision: outcome.effectiveDecision,
      sideEffect: outcome.sideEffectExecuted,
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
  state: HookLifecycleState,
  goalSpec: BreakFixGoalSpec,
  _config: HookLifecycleSandboxConfig,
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

function describeForA11y(state: HookLifecycleState, config: HookLifecycleSandboxConfig): string {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const broken = getBrokenInvariants(state, config).length;
  const health =
    broken === 0
      ? "All active hook invariants are healthy."
      : `${broken} hook invariant${broken === 1 ? " is" : "s are"} broken.`;
  return [
    `Hook Lifecycle Sandbox, ${config.scenarioLabel}.`,
    `Step ${state.stepIndex + 1} of ${config.steps.length}: ${step.title}.`,
    `Decision: ${outcome.effectiveDecision}. Side effect executed: ${outcome.sideEffectExecuted ? "yes" : "no"}.`,
    `Consequence: ${outcome.headline}.`,
    health,
  ].join(" ");
}

function listValidTargets(config: HookLifecycleSandboxConfig): WidgetValidTargets {
  return {
    nodeIds: config.nodes.map((n) => n.id),
    fileIds: config.files.map((f) => f.fileId),
    presetIds: Object.keys(config.presets),
    maxStepIndex: lastStepIndex(config),
  };
}

export interface HookLifecycleSandboxEngine
  extends WidgetEngine<HookLifecycleSandboxConfig, HookLifecycleState, HookLifecycleAction> {
  describeConsequence(
    state: HookLifecycleState,
    config: HookLifecycleSandboxConfig,
  ): HookConsequence;
  getBrokenInvariants(
    state: HookLifecycleState,
    config: HookLifecycleSandboxConfig,
  ): { code: string; targetId?: string; message: string }[];
}

export const engine: HookLifecycleSandboxEngine = {
  kind: "hook-lifecycle-sandbox",
  configSchema: HookLifecycleSandboxConfigSchema,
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
