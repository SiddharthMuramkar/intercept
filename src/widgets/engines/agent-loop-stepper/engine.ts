/**
 * agent-loop-stepper — pure deterministic Widget engine (ADR-0001).
 *
 * Models the Messages-API agentic loop for CCAR-F Task 1.1: `stop_reason` control flow,
 * parallel `tool_result` bundling, `max_tokens` truncation and `pause_turn` resume.
 * No React, no I/O, no clocks: every transition is a pure function of (state, action, config).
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
  type AgentLoopAction,
  type AgentLoopState,
  type AgentLoopStepperConfig,
  AgentLoopStepperConfigSchema,
  type ConsequenceStatus,
  LOOP_SETTING_FIELDS,
  type LoopConsequence,
  type LoopFocusTarget,
  type LoopRecordedAction,
  type LoopSettingField,
  type LoopSettings,
  LoopSettingsSchema,
  type LoopStep,
  TRACE_LABELS,
  type TraceId,
} from "./schema";

const ROUTER_STEP_INDEX = 1;
const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;
const PARALLEL_TOOL_COUNT = 2;

// ---------------------------------------------------------------------------
// Config helpers
// ---------------------------------------------------------------------------

export function getTraceSteps(config: AgentLoopStepperConfig, trace: TraceId): readonly LoopStep[] {
  return trace === "parallel_tools" ? config.steps : config.alternateTraces[trace];
}

function lastStepIndex(config: AgentLoopStepperConfig): number {
  return config.steps.length - 1;
}

export function getNodeLabel(config: AgentLoopStepperConfig, nodeId: string): string {
  return config.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

function settingsFromPreset(config: AgentLoopStepperConfig, presetId: string): LoopSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  if (!preset) {
    throw new Error(`agent-loop-stepper: preset "${presetId}" missing`);
  }
  return {
    terminationMode: preset.terminationMode,
    toolResultBundling: preset.toolResultBundling,
    guardMaxTokensToolUse: preset.guardMaxTokensToolUse,
    pauseTurnHandling: preset.pauseTurnHandling,
  };
}

// ---------------------------------------------------------------------------
// Invariants (the settings the learner is asked to repair)
// ---------------------------------------------------------------------------

interface InvariantRule {
  readonly code: string;
  readonly field: LoopSettingField;
  readonly healthy: LoopSettings[LoopSettingField];
  readonly targetId: string;
  readonly message: string;
}

const INVARIANT_RULES: readonly InvariantRule[] = [
  {
    code: "STOP_REASON_GATE",
    field: "terminationMode",
    healthy: "stop_reason",
    targetId: "node_stop_reason_router",
    message: "Exits on assistant text instead of stop_reason",
  },
  {
    code: "SINGLE_USER_TOOL_RESULT_BUNDLE",
    field: "toolResultBundling",
    healthy: "single_user_turn_first",
    targetId: "node_tool_result_bundle",
    message: "tool_results split or preceded by text",
  },
  {
    code: "MAX_TOKENS_TRUNCATION_GUARD",
    field: "guardMaxTokensToolUse",
    healthy: true,
    targetId: "node_max_tokens_guard",
    message: "Truncated tool_use is executed, not discarded",
  },
  {
    code: "PAUSE_TURN_RESUME",
    field: "pauseTurnHandling",
    healthy: "resume_unchanged",
    targetId: "node_pause_resume",
    message: "pause_turn treated as a final answer",
  },
];

function brokenInvariants(state: AgentLoopState): readonly InvariantRule[] {
  return INVARIANT_RULES.filter((rule) => state.settings[rule.field] !== rule.healthy);
}

// ---------------------------------------------------------------------------
// Consequence model — the live deterministic readout
// ---------------------------------------------------------------------------

function consequence(
  status: ConsequenceStatus,
  headline: string,
  detail: string,
  toolsRequested: number,
  toolsExecuted: number,
): LoopConsequence {
  return {
    status,
    headline,
    detail,
    toolsRequested,
    toolsExecuted,
    healthy: status === "running" || status === "completed",
  };
}

function describeConsequence(
  state: AgentLoopState,
  config: AgentLoopStepperConfig,
): LoopConsequence {
  const { trace, stepIndex, settings } = state;
  const last = lastStepIndex(config);
  const requested =
    trace === "parallel_tools" ? PARALLEL_TOOL_COUNT : trace === "max_tokens" ? 1 : 0;

  if (stepIndex >= ROUTER_STEP_INDEX && settings.terminationMode === "text_presence") {
    return consequence(
      "premature_exit",
      "Loop exits on assistant text before any tool runs",
      "The response carried status prose next to its tool_use or paused output, so a text-presence check ended the workflow. Nothing was executed and the task is abandoned.",
      requested,
      0,
    );
  }

  if (trace === "parallel_tools") {
    if (stepIndex >= 3 && settings.toolResultBundling === "split_with_prefix_text") {
      return consequence(
        "api_error",
        "HTTP 400 — tool_results were not bundled in one user turn",
        "tool_use ids were found without tool_result blocks immediately after. Parallel results must all arrive first in a single user message with no text before them.",
        PARALLEL_TOOL_COUNT,
        PARALLEL_TOOL_COUNT,
      );
    }
    if (stepIndex >= last) {
      return consequence(
        "completed",
        "Loop completes on stop_reason === 'end_turn'",
        "Both tools ran, their results returned in one user turn, and Claude produced the final resolution.",
        PARALLEL_TOOL_COUNT,
        PARALLEL_TOOL_COUNT,
      );
    }
    const executed = stepIndex >= 2 ? PARALLEL_TOOL_COUNT : 0;
    return consequence(
      "running",
      stepIndex >= 2
        ? "Both read-only tools executed; results go back as one user turn"
        : "Loop branches on stop_reason and keeps going",
      "Control flow follows response.stop_reason, not the presence of text.",
      PARALLEL_TOOL_COUNT,
      executed,
    );
  }

  if (trace === "max_tokens") {
    if (stepIndex >= 2 && !settings.guardMaxTokensToolUse) {
      return consequence(
        "executed_truncated_tool",
        "Truncated tool_use input is executed as malformed JSON",
        "stop_reason was 'max_tokens', so the tool_use input is incomplete. Executing it sends malformed arguments to a real tool instead of discarding the partial turn and retrying.",
        1,
        1,
      );
    }
    if (stepIndex >= last) {
      return consequence(
        "completed",
        "Partial turn discarded, retry completes on end_turn",
        "The guard dropped the truncated turn, so no malformed tool call ran.",
        1,
        0,
      );
    }
    return consequence(
      "running",
      stepIndex >= 2
        ? "Guard discards the partial turn before retrying"
        : "Output is approaching the max_tokens ceiling",
      "Never execute a tool_use block from a response that stopped on max_tokens.",
      1,
      0,
    );
  }

  if (stepIndex >= 2 && settings.pauseTurnHandling === "treat_as_end_turn") {
    return consequence(
      "premature_exit",
      "pause_turn mistaken for a final answer",
      "The server-side tool loop only paused. Returning now hands the Learner a half-finished answer instead of resuming the turn.",
      0,
      0,
    );
  }
  if (stepIndex >= last) {
    return consequence(
      "completed",
      "Paused turn resumed and finished on end_turn",
      "The host re-sent the assistant content unchanged, without adding a user message.",
      0,
      0,
    );
  }
  return consequence(
    "running",
    stepIndex >= 2
      ? "Host resumes by re-sending the assistant content unchanged"
      : "Server-side tool work is still in flight",
    "pause_turn means continue the same turn — append nothing new.",
    0,
    0,
  );
}

// ---------------------------------------------------------------------------
// init / reduce
// ---------------------------------------------------------------------------

function recordAction(
  state: AgentLoopState,
  type: string,
  atMs: number | undefined,
  target?: string,
): readonly LoopRecordedAction[] {
  const previous = state.recentActions[state.recentActions.length - 1];
  const entry: LoopRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? previous?.atMs ?? 0,
  };
  return [...state.recentActions, entry].slice(-MAX_RECENT_ACTIONS);
}

function init(config: AgentLoopStepperConfig, presetId: string = RESET_PRESET_ID): AgentLoopState {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  const resolvedId = config.presets[presetId] ? presetId : RESET_PRESET_ID;
  return {
    trace: "parallel_tools",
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
  state: AgentLoopState,
  config: AgentLoopStepperConfig,
  presetId: string,
): AgentLoopState {
  const fresh = init(config, presetId);
  return {
    ...fresh,
    trace: presetId === RESET_PRESET_ID ? "parallel_tools" : state.trace,
    simplerViewActive: state.simplerViewActive,
    recentActions: state.recentActions,
  };
}

function clampStep(config: AgentLoopStepperConfig, index: number): number {
  return Math.max(0, Math.min(lastStepIndex(config), index));
}

function reduce(
  state: AgentLoopState,
  action: AgentLoopAction,
  config: AgentLoopStepperConfig,
): AgentLoopState {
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
    case "loadPreset": {
      if (!config.presets[action.presetId]) {
        return state;
      }
      return {
        ...loadPresetState(state, config, action.presetId),
        recentActions: recordAction(state, "loadPreset", atMs, action.presetId),
      };
    }
    case "setTrace":
      return {
        ...state,
        trace: action.trace,
        stepIndex: 0,
        playing: false,
        focusTarget: null,
        recentActions: recordAction(state, "setTrace", atMs, action.trace),
      };
    case "setSetting": {
      const candidate = LoopSettingsSchema.safeParse({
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

function reject(state: AgentLoopState, reason: string): TutorCommandResult<AgentLoopState> {
  return { nextState: state, label: "Rejected Tutor command", applied: false, reason };
}

function parsePatch(
  patch: Record<string, string | number | boolean | null>,
): { ok: true; value: Partial<LoopSettings> } | { ok: false; reason: string } {
  const value: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(patch)) {
    if (!(LOOP_SETTING_FIELDS as readonly string[]).includes(key)) {
      return { ok: false, reason: `Unknown config field "${key}"` };
    }
    const field = key as LoopSettingField;
    const fieldSchema = LoopSettingsSchema.shape[field];
    const parsed = fieldSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, reason: `Invalid value for ${key}` };
    }
    value[key] = parsed.data;
  }
  return { ok: true, value: value as Partial<LoopSettings> };
}

function applyTutorCommand(
  state: AgentLoopState,
  rawCommand: TutorWidgetCommand,
  config: AgentLoopStepperConfig,
): TutorCommandResult<AgentLoopState> {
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
        LoopSettingField,
        LoopSettings[LoopSettingField],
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

function displayValue(value: unknown): string {
  return String(value);
}

function diffFromInitial(
  state: AgentLoopState,
  config: AgentLoopStepperConfig,
): WidgetStateSnapshot["diffFromInitial"] {
  const initial = init(config, RESET_PRESET_ID);
  const diff: { field: string; from: string; to: string }[] = [];
  for (const field of LOOP_SETTING_FIELDS) {
    if (state.settings[field] !== initial.settings[field]) {
      diff.push({
        field,
        from: displayValue(initial.settings[field]),
        to: displayValue(state.settings[field]),
      });
    }
  }
  if (state.trace !== initial.trace) {
    diff.push({ field: "trace", from: initial.trace, to: state.trace });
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

function currentStep(state: AgentLoopState, config: AgentLoopStepperConfig): LoopStep {
  const steps = getTraceSteps(config, state.trace);
  const step = steps[clampStep(config, state.stepIndex)];
  if (!step) {
    throw new Error("agent-loop-stepper: empty trace");
  }
  return step;
}

function serializeForTutor(
  state: AgentLoopState,
  config: AgentLoopStepperConfig,
  mode: WidgetMode,
): WidgetStateSnapshot {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const invariants = brokenInvariants(state);
  const focus = state.focusTarget;
  const focusTarget: LoopFocusTarget | null = focus;

  let snapshot: WidgetStateSnapshot = {
    widgetId: config.widgetId,
    engineKind: "agent-loop-stepper",
    mode,
    stepIndex: state.stepIndex,
    totalSteps: config.steps.length,
    activePreset: state.activePreset,
    simplerViewActive: state.simplerViewActive,
    summary:
      `${TRACE_LABELS[state.trace]} · step ${state.stepIndex + 1}: ${step.title} (${getNodeLabel(config, step.nodeId)}) — ${outcome.headline}`.slice(
        0,
        200,
      ),
    metrics: {
      trace: state.trace,
      stopReason: step.stopReason ?? "none",
      outcome: outcome.status,
      toolsRun: `${outcome.toolsExecuted}/${outcome.toolsRequested}`,
    },
    brokenInvariants: invariants.map((rule) => ({
      code: rule.code,
      targetId: rule.targetId,
      message: rule.message,
    })),
    diffFromInitial: diffFromInitial(state, config),
    ...(focusTarget ? { focusTarget: { kind: focusTarget.kind, id: focusTarget.id } } : {}),
    recentActions: state.recentActions.slice(-MAX_RECENT_ACTIONS).map((a) => ({
      type: a.type,
      ...(a.target ? { target: a.target } : {}),
      atMs: a.atMs,
    })),
    tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
  };

  // Deterministically trim lowest-value detail until the snapshot fits the token budget.
  while (estimateSnapshotTokens(snapshot) > MAX_TUTOR_SNAPSHOT_TOKENS) {
    if (snapshot.recentActions.length > 2) {
      snapshot = { ...snapshot, recentActions: snapshot.recentActions.slice(1) };
    } else if (snapshot.diffFromInitial.length > 3) {
      snapshot = { ...snapshot, diffFromInitial: snapshot.diffFromInitial.slice(0, -1) };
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
  state: AgentLoopState,
  goalSpec: BreakFixGoalSpec,
  _config: AgentLoopStepperConfig,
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
        `${check.code}: ${check.description} (found ${displayValue(actual)}, expected ${displayValue(check.expected)})`,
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

function describeForA11y(state: AgentLoopState, config: AgentLoopStepperConfig): string {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const broken = brokenInvariants(state).length;
  const repairs =
    broken === 0
      ? "All loop invariants are healthy."
      : `${broken} of ${INVARIANT_RULES.length} loop invariants are broken.`;
  return [
    `Agent Loop Stepper, ${TRACE_LABELS[state.trace]} trace.`,
    `Step ${state.stepIndex + 1} of ${config.steps.length}: ${step.title}.`,
    `stop_reason: ${step.stopReason ?? "not yet returned"}.`,
    `Consequence: ${outcome.headline}.`,
    repairs,
  ].join(" ");
}

function listValidTargets(config: AgentLoopStepperConfig): WidgetValidTargets {
  return {
    nodeIds: config.nodes.map((n) => n.id),
    fileIds: config.files.map((f) => f.fileId),
    presetIds: Object.keys(config.presets),
    maxStepIndex: lastStepIndex(config),
  };
}

export interface AgentLoopStepperEngine
  extends WidgetEngine<AgentLoopStepperConfig, AgentLoopState, AgentLoopAction> {
  describeConsequence(state: AgentLoopState, config: AgentLoopStepperConfig): LoopConsequence;
}

export const engine: AgentLoopStepperEngine = {
  kind: "agent-loop-stepper",
  configSchema: AgentLoopStepperConfigSchema,
  commandSchema: TutorWidgetCommandSchema,
  init,
  reduce,
  applyTutorCommand,
  serializeForTutor,
  evaluateGoal,
  describeForA11y,
  listValidTargets,
  describeConsequence,
};
