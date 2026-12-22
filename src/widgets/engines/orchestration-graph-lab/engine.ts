/**
 * orchestration-graph-lab — pure deterministic Widget engine (ADR-0001).
 *
 * Models Coordinator-Subagent fan-out, isolated subagent context, Task/Agent
 * spawning, decomposition strategies, and --resume / fork_session DAGs.
 * Framework-free, pure, deterministic: zero React, zero I/O, zero clocks.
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
  ORCHESTRATION_SETTING_FIELDS,
  type OrchestrationConsequence,
  type OrchestrationConsequenceStatus,
  type OrchestrationGraphAction,
  type OrchestrationGraphLabConfig,
  OrchestrationGraphLabConfigSchema,
  type OrchestrationGraphState,
  type OrchestrationRecordedAction,
  type OrchestrationSettingField,
  type OrchestrationSettings,
  OrchestrationSettingsSchema,
  type OrchestrationStep,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

export function getNodeLabel(config: OrchestrationGraphLabConfig, nodeId: string): string {
  return config.nodes.find((n) => n.id === nodeId)?.label ?? nodeId;
}

function lastStepIndex(config: OrchestrationGraphLabConfig): number {
  return config.steps.length - 1;
}

function clampStep(config: OrchestrationGraphLabConfig, index: number): number {
  return Math.max(0, Math.min(lastStepIndex(config), index));
}

function settingsFromPreset(
  config: OrchestrationGraphLabConfig,
  presetId: string,
): OrchestrationSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  const merged: OrchestrationSettings = { ...config.defaultSettings };
  if (!preset) {
    return merged;
  }
  for (const field of ORCHESTRATION_SETTING_FIELDS) {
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
  readonly field: OrchestrationSettingField;
  readonly isBroken: (value: OrchestrationSettings[OrchestrationSettingField]) => boolean;
  readonly message: string;
  readonly preferredRoles: readonly string[];
}

const INVARIANT_RULES: readonly InvariantRule[] = [
  {
    code: "TASK_TOOL_ALLOWED",
    field: "coordinatorIncludesTask",
    isBroken: (v) => v !== true,
    message: 'Coordinator omits "Task" from allowedTools',
    preferredRoles: ["coordinator"],
  },
  {
    code: "PARALLEL_TURN_FANOUT",
    field: "fanoutMode",
    isBroken: (v) => v !== "parallel_single_turn",
    message: "Subagents run sequentially or via fixed full pipeline",
    preferredRoles: ["coordinator", "subagent"],
  },
  {
    code: "EXPLICIT_CONTEXT_HANDOFF",
    field: "contextHandoff",
    isBroken: (v) => v !== "explicit_structured",
    message: "Subagents assume inherited context instead of explicit payloads",
    preferredRoles: ["subagent"],
  },
  {
    code: "BREADTH_PARTITIONING",
    field: "breadthPartitioning",
    isBroken: (v) => v !== "non_overlapping",
    message: "Coordinator partitions are narrow or overlapping",
    preferredRoles: ["coordinator", "pipeline_stage"],
  },
  {
    code: "DECOMPOSITION_STRATEGY",
    field: "decompositionStrategy",
    isBroken: (v) => v !== "adaptive_or_chained",
    message: "Single-pass or parallel coupled edits cause dilution/conflicts",
    preferredRoles: ["pipeline_stage", "coordinator"],
  },
  {
    code: "SESSION_STRATEGY",
    field: "sessionStrategy",
    isBroken: (v) => v === "blind_resume_stale",
    message: "Blindly resuming a stale session reuses invalidated tool outputs",
    preferredRoles: ["session"],
  },
  {
    code: "FILESYSTEM_NOTE",
    field: "filesystemNote",
    isBroken: (v) => v === "assumed_reverted_by_fork",
    message: "Assumes fork_session clones or reverts files on disk",
    preferredRoles: ["filesystem", "session"],
  },
];

function findTargetNode(
  config: OrchestrationGraphLabConfig,
  preferredRoles: readonly string[],
): string | undefined {
  for (const role of preferredRoles) {
    const match = config.nodes.find((n) => n.role === role);
    if (match) {
      return match.id;
    }
  }
  return config.nodes[0]?.id;
}

function getBrokenInvariants(
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
): { code: string; targetId?: string; message: string }[] {
  const active = new Set(config.activeInvariantFields);
  return INVARIANT_RULES.filter(
    (rule) => active.has(rule.field) && rule.isBroken(state.settings[rule.field]),
  ).map((rule) => {
    const targetId = findTargetNode(config, rule.preferredRoles);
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
  status: OrchestrationConsequenceStatus,
  headline: string,
  detail: string,
  rounds: number,
  isolatedSubagents: number,
): OrchestrationConsequence {
  return {
    status,
    headline,
    detail,
    rounds,
    isolatedSubagents,
    healthy: status === "running" || status === "healthy",
  };
}

function describeConsequence(
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
): OrchestrationConsequence {
  const active = new Set(config.activeInvariantFields);
  const subagentCount = config.nodes.filter((n) => n.role === "subagent").length;
  const s = state.settings;
  const last = lastStepIndex(config);

  if (active.has("coordinatorIncludesTask") && !s.coordinatorIncludesTask) {
    return makeConsequence(
      "missing_spawn_tool",
      'Spawn blocked — "Task" missing from coordinator allowedTools',
      'In CCAR-F v1.2, the coordinator must list "Task" in allowedTools alongside AgentDefinition specs to invoke subagents.',
      0,
      subagentCount,
    );
  }
  if (active.has("sessionStrategy") && s.sessionStrategy === "blind_resume_stale") {
    return makeConsequence(
      "stale_context",
      "Stale tool outputs reused after external file edits",
      "Blindly resuming a session with outdated reads produces wrong edits. Inform it of exact changed files or start a fresh session seeded with a summary.",
      1,
      subagentCount,
    );
  }
  if (active.has("filesystemNote") && s.filesystemNote === "assumed_reverted_by_fork") {
    return makeConsequence(
      "disk_mismatch",
      "Filesystem mismatch — fork_session never reverts disk edits",
      "Forking branches conversation history only. On-disk files remain mutated unless reverted with file checkpointing or git.",
      1,
      subagentCount,
    );
  }
  if (active.has("contextHandoff") && s.contextHandoff === "assume_inherited") {
    return makeConsequence(
      "context_loss",
      "Subagents miss prior findings because context is isolated",
      "Non-fork subagents start with a fresh isolated context and cannot read coordinator history or sibling outputs. Pass findings and source metadata explicitly.",
      Math.max(1, subagentCount),
      subagentCount,
    );
  }
  if (active.has("decompositionStrategy") && s.decompositionStrategy !== "adaptive_or_chained") {
    return s.decompositionStrategy === "monolithic_single_pass"
      ? makeConsequence(
          "attention_dilution",
          "Single-pass review dilutes attention and contradicts itself",
          "Large multi-file reviews degrade when crammed into one prompt. Split into per-file local passes plus a cross-file integration pass.",
          1,
          subagentCount,
        )
      : makeConsequence(
          "attention_dilution",
          "Parallelizing tightly coupled edits creates conflicting changes",
          "Files sharing types and contracts belong in a sequential chain or single owner—reserve parallel fan-out for independent breadth-first work.",
          Math.max(2, subagentCount),
          subagentCount,
        );
  }
  if (active.has("breadthPartitioning") && s.breadthPartitioning === "narrow_overlapping") {
    return makeConsequence(
      "narrow_coverage",
      "Coordinator decomposition leaves coverage gaps downstream",
      "Overly narrow or overlapping subagent partitions starve synthesis regardless of how sharp each subagent's prompt is.",
      Math.max(1, subagentCount),
      subagentCount,
    );
  }
  if (active.has("fanoutMode") && s.fanoutMode === "sequential_turns") {
    return makeConsequence(
      "serialized_latency",
      "Independent subagents serialized across multiple turns",
      "Emitting one Task call per turn multiplies end-to-end latency. Emit independent Task calls together in a single coordinator turn.",
      Math.max(2, subagentCount),
      subagentCount,
    );
  }
  if (active.has("fanoutMode") && s.fanoutMode === "fixed_full_pipeline") {
    return makeConsequence(
      "serialized_latency",
      "Fixed pipeline wastes subagent calls on simple queries",
      "Dispatch subagents dynamically based on query complexity instead of running every specialist unconditionally.",
      Math.max(2, subagentCount),
      subagentCount,
    );
  }

  const rounds = config.scenarioMode === "session-dag" ? 1 : subagentCount > 0 ? 1 : 2;
  if (state.stepIndex >= last) {
    return makeConsequence(
      "healthy",
      "Orchestration graph healthy and complete",
      "Every active isolation, decomposition, spawning, and session invariant is satisfied at the final step.",
      rounds,
      subagentCount,
    );
  }
  return makeConsequence(
    "running",
    `Step ${state.stepIndex + 1} healthy — invariants satisfied`,
    "Continue stepping through the graph or toggle a setting to inspect failure modes live.",
    rounds,
    subagentCount,
  );
}

// ---------------------------------------------------------------------------
// init / reduce
// ---------------------------------------------------------------------------

function recordAction(
  state: OrchestrationGraphState,
  type: string,
  atMs: number | undefined,
  target?: string,
): readonly OrchestrationRecordedAction[] {
  const previous = state.recentActions[state.recentActions.length - 1];
  const entry: OrchestrationRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? previous?.atMs ?? 0,
  };
  return [...state.recentActions, entry].slice(-MAX_RECENT_ACTIONS);
}

function init(
  config: OrchestrationGraphLabConfig,
  presetId: string = RESET_PRESET_ID,
): OrchestrationGraphState {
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
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
  presetId: string,
): OrchestrationGraphState {
  const fresh = init(config, presetId);
  return {
    ...fresh,
    simplerViewActive: state.simplerViewActive,
    recentActions: state.recentActions,
  };
}

function reduce(
  state: OrchestrationGraphState,
  action: OrchestrationGraphAction,
  config: OrchestrationGraphLabConfig,
): OrchestrationGraphState {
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
      const candidate = OrchestrationSettingsSchema.safeParse({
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

function reject(
  state: OrchestrationGraphState,
  reason: string,
): TutorCommandResult<OrchestrationGraphState> {
  return { nextState: state, label: "Rejected Tutor command", applied: false, reason };
}

function parsePatch(
  patch: Record<string, string | number | boolean | null>,
): { ok: true; value: Partial<OrchestrationSettings> } | { ok: false; reason: string } {
  const value: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(patch)) {
    if (!(ORCHESTRATION_SETTING_FIELDS as readonly string[]).includes(key)) {
      return { ok: false, reason: `Unknown config field "${key}"` };
    }
    const field = key as OrchestrationSettingField;
    const parsed = OrchestrationSettingsSchema.shape[field].safeParse(raw);
    if (!parsed.success) {
      return { ok: false, reason: `Invalid value for ${key}` };
    }
    value[key] = parsed.data;
  }
  return { ok: true, value: value as Partial<OrchestrationSettings> };
}

function applyTutorCommand(
  state: OrchestrationGraphState,
  rawCommand: TutorWidgetCommand,
  config: OrchestrationGraphLabConfig,
): TutorCommandResult<OrchestrationGraphState> {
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
        OrchestrationSettingField,
        OrchestrationSettings[OrchestrationSettingField],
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
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
): OrchestrationStep {
  const step = config.steps[clampStep(config, state.stepIndex)];
  if (!step) {
    throw new Error("orchestration-graph-lab: empty steps");
  }
  return step;
}

function diffFromInitial(
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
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
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
  mode: WidgetMode,
): WidgetStateSnapshot {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const invariants = getBrokenInvariants(state, config);

  let snapshot: WidgetStateSnapshot = {
    widgetId: config.widgetId,
    engineKind: "orchestration-graph-lab",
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
      mode: config.scenarioMode,
      outcome: outcome.status,
      rounds: outcome.rounds,
      isolatedSubagents: outcome.isolatedSubagents,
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
  state: OrchestrationGraphState,
  goalSpec: BreakFixGoalSpec,
  _config: OrchestrationGraphLabConfig,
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
  state: OrchestrationGraphState,
  config: OrchestrationGraphLabConfig,
): string {
  const step = currentStep(state, config);
  const outcome = describeConsequence(state, config);
  const broken = getBrokenInvariants(state, config).length;
  const health =
    broken === 0
      ? "All active orchestration invariants are healthy."
      : `${broken} orchestration invariant${broken === 1 ? " is" : "s are"} broken.`;
  return [
    `Orchestration Graph Lab, ${config.scenarioLabel}.`,
    `Step ${state.stepIndex + 1} of ${config.steps.length}: ${step.title}.`,
    `Active node: ${getNodeLabel(config, step.nodeId)}.`,
    `Consequence: ${outcome.headline}.`,
    health,
  ].join(" ");
}

function listValidTargets(config: OrchestrationGraphLabConfig): WidgetValidTargets {
  return {
    nodeIds: config.nodes.map((n) => n.id),
    fileIds: config.files.map((f) => f.fileId),
    presetIds: Object.keys(config.presets),
    maxStepIndex: lastStepIndex(config),
  };
}

export interface OrchestrationGraphLabEngine
  extends WidgetEngine<
    OrchestrationGraphLabConfig,
    OrchestrationGraphState,
    OrchestrationGraphAction
  > {
  describeConsequence(
    state: OrchestrationGraphState,
    config: OrchestrationGraphLabConfig,
  ): OrchestrationConsequence;
  getBrokenInvariants(
    state: OrchestrationGraphState,
    config: OrchestrationGraphLabConfig,
  ): { code: string; targetId?: string; message: string }[];
}

export const engine: OrchestrationGraphLabEngine = {
  kind: "orchestration-graph-lab",
  configSchema: OrchestrationGraphLabConfigSchema,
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
