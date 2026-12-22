/**
 * context-window-budgeter — pure deterministic Widget engine (ADR-0001).
 *
 * Models CCAR-F Task 5.1 (pinned case facts, tool-output trimming, lost-in-the-middle recall,
 * v1.2 sliding windows & tool-definition overhead) and Task 5.4 (subagent isolation, scratchpads,
 * phase summaries, crash-recovery manifests, /compact).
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
  CONTEXT_BUDGETER_NODE_IDS,
  type ContextBudgetControls,
  ContextBudgetControlsSchema,
  type ContextBudgeterNodeId,
  type ContextBudgetMetrics,
  type ContextRecordedAction,
  type ContextWindowBudgeterAction,
  type ContextWindowBudgeterConfig,
  ContextWindowBudgeterConfigSchema,
  type ContextWindowBudgeterState,
  type FactIntegrityItem,
  type TokenSegment,
} from "./schema";

const MAX_RECENT_ACTIONS = 5;
const COMPACTION_FACTOR = 0.42;
const SUBAGENT_OUTPUT_FACTOR = 0.28;
const ARTIFACT_TOKENS = 900;
const HEALTHY_TOOL_LIMIT = 15;
const HEALTHY_SLIDING_WINDOW_MAX_TURNS = 8;

const NODE_LABELS: Readonly<Record<ContextBudgeterNodeId, string>> = {
  node_system_prompt: "System Prompt",
  node_tool_definitions: "Tool Definitions",
  node_case_facts: "Pinned Case Facts",
  node_sliding_window: "Sliding Window",
  node_tool_outputs: "Tool Outputs",
  node_lost_in_middle: "Position Ordering",
  node_exploration_artifacts: "Exploration Artifacts",
  node_runtime_notes: "Runtime Notes",
};

export function getContextNodeLabel(nodeId: ContextBudgeterNodeId): string {
  return NODE_LABELS[nodeId];
}

function recordAction(
  prev: readonly ContextRecordedAction[],
  type: string,
  atMs: number,
  target?: string,
): readonly ContextRecordedAction[] {
  const entry: ContextRecordedAction = {
    type,
    ...(target !== undefined ? { target } : {}),
    atMs: Math.max(0, Math.round(atMs)),
  };
  return [...prev, entry].slice(-MAX_RECENT_ACTIONS);
}

function clampStep(index: number, config: ContextWindowBudgeterConfig): number {
  return Math.max(0, Math.min(config.steps.length - 1, Math.trunc(index)));
}

function buildPresetState(
  config: ContextWindowBudgeterConfig,
  presetId: string,
  simplerViewActive = false,
): ContextWindowBudgeterState {
  const preset = config.presets[presetId] ?? config.presets.reset;
  if (!preset) {
    throw new Error(`context-window-budgeter missing preset "${presetId}"`);
  }
  return {
    stepIndex: clampStep(preset.stepIndex, config),
    controls: { ...preset.controls },
    activePreset: Object.hasOwn(config.presets, presetId) ? presetId : "reset",
    simplerViewActive,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function truncate(text: string, maxLen: number): string {
  return text.length <= maxLen ? text : `${text.slice(0, maxLen - 1)}…`;
}

export function computeContextMetrics(
  state: ContextWindowBudgeterState,
  config: ContextWindowBudgeterConfig,
): ContextBudgetMetrics {
  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const turnNumber = step?.turnNumber ?? 1;
  const toolCalls = step?.toolCallsSoFar ?? 0;
  const retrievedDocs = step?.retrievedDocsSoFar ?? 0;
  const summarizationPasses = step?.summarizationPasses ?? 0;
  const c = state.controls;

  const systemTokens = config.systemPromptTokens;
  const toolDefsTokens = c.registeredToolCount * config.avgToolSchemaTokens;
  const caseFactsTokens = c.pinCaseFacts ? config.caseFactsTokens : 0;

  const activeHistoryTurns = c.slidingWindowEnabled
    ? Math.min(turnNumber, c.slidingWindowTurns)
    : turnNumber;
  const rawHistoryTokens = activeHistoryTurns * config.historyTokensPerTurn;

  const activeDocs = c.slidingWindowEnabled
    ? Math.min(retrievedDocs, Math.max(2, Math.ceil(c.slidingWindowTurns / 2)))
    : retrievedDocs;
  const rawRetrievedTokens = activeDocs * config.retrievalTokensPerTurn;

  const perToolTokens = c.trimToolOutputs
    ? config.trimmedToolOutputTokensPerCall
    : config.rawToolOutputTokensPerCall;
  let toolOutputsTokens = toolCalls * perToolTokens;
  if (c.subagentIsolation) {
    toolOutputsTokens = Math.round(toolOutputsTokens * SUBAGENT_OUTPUT_FACTOR);
  }

  let historyTokens = rawHistoryTokens;
  let retrievedTokens = rawRetrievedTokens;
  if (c.compactApplied) {
    historyTokens = Math.round(historyTokens * COMPACTION_FACTOR);
    retrievedTokens = Math.round(retrievedTokens * COMPACTION_FACTOR);
    toolOutputsTokens = Math.round(toolOutputsTokens * COMPACTION_FACTOR);
  }

  const artifactsTokens =
    config.variant === "codebase"
      ? (c.scratchpadEnabled ? ARTIFACT_TOKENS : 0) +
        (c.phaseSummaryEnabled ? Math.round(ARTIFACT_TOKENS * 0.7) : 0) +
        (c.crashRecoveryManifest ? Math.round(ARTIFACT_TOKENS * 0.5) : 0)
      : 0;

  const segments: TokenSegment[] = [
    {
      key: "system",
      label: "System prompt",
      tokens: systemTokens,
      nodeId: "node_system_prompt",
    },
    {
      key: "tool_defs",
      label: `Tool defs (${c.registeredToolCount})`,
      tokens: toolDefsTokens,
      nodeId: "node_tool_definitions",
    },
    ...(caseFactsTokens > 0
      ? [
          {
            key: "case_facts" as const,
            label: "Pinned case facts",
            tokens: caseFactsTokens,
            nodeId: "node_case_facts" as const,
          },
        ]
      : []),
    {
      key: "history",
      label: `History (${activeHistoryTurns}t)`,
      tokens: historyTokens,
      nodeId: "node_sliding_window",
    },
    ...(retrievedTokens > 0
      ? [
          {
            key: "retrieved" as const,
            label: `Retrieved (${activeDocs})`,
            tokens: retrievedTokens,
            nodeId: "node_sliding_window" as const,
          },
        ]
      : []),
    {
      key: "tool_outputs",
      label: c.trimToolOutputs ? "Trimmed tool outputs" : "Raw tool outputs",
      tokens: toolOutputsTokens,
      nodeId: "node_tool_outputs",
    },
    ...(artifactsTokens > 0
      ? [
          {
            key: "artifacts" as const,
            label: "Scratchpad & manifests",
            tokens: artifactsTokens,
            nodeId: "node_exploration_artifacts" as const,
          },
        ]
      : []),
  ];

  const totalTokens = segments.reduce((sum, seg) => sum + seg.tokens, 0);
  const utilizationPct = Math.round((totalTokens / config.windowBudgetTokens) * 100);
  const overBudget = totalTokens > config.windowBudgetTokens;
  const toolDefsSharePct = Math.round((toolDefsTokens / Math.max(1, totalTokens)) * 100);

  const introducedFacts = config.trackedFacts.filter((f) => f.introducedAtTurn <= turnNumber);
  const factItems: FactIntegrityItem[] = introducedFacts.map((fact) => {
    const softened =
      !c.pinCaseFacts &&
      summarizationPasses > 0 &&
      !(config.variant === "codebase" && c.scratchpadEnabled && c.phaseSummaryEnabled);
    return {
      id: fact.id,
      label: fact.label,
      exactValue: fact.exactValue,
      renderedValue: softened ? fact.softenedValue : fact.exactValue,
      intact: !softened,
    };
  });
  const retainedFactsCount = factItems.filter((f) => f.intact).length;
  const factIntegrityPct =
    factItems.length === 0 ? 100 : Math.round((retainedFactsCount / factItems.length) * 100);

  const bloatPenalty = Math.min(35, Math.max(0, Math.round((utilizationPct - 45) * 0.6)));
  const middleRecallPct = c.summaryFirstHeaders
    ? Math.max(78, 96 - Math.round(bloatPenalty * 0.25))
    : Math.max(28, 66 - bloatPenalty);
  const startRecallPct = c.summaryFirstHeaders ? 97 : 91;
  const endRecallPct = Math.max(82, 95 - Math.round(bloatPenalty * 0.15));

  const attentionZones = [
    {
      position: "start" as const,
      label: "Beginning",
      recallPct: startRecallPct,
      contentSummary: c.summaryFirstHeaders
        ? "Executive key findings + pinned case facts"
        : "Generic system preamble + old unindexed logs",
    },
    {
      position: "middle" as const,
      label: "Middle",
      recallPct: middleRecallPct,
      contentSummary: c.summaryFirstHeaders
        ? "Structured, headered supporting detail"
        : "Key findings buried inside verbose dumps",
    },
    {
      position: "end" as const,
      label: "End",
      recallPct: endRecallPct,
      contentSummary: "Latest user request & active constraints",
    },
  ];

  const explorationGaps =
    config.variant === "codebase"
      ? [
          !c.subagentIsolation,
          !c.scratchpadEnabled,
          !c.phaseSummaryEnabled,
          !c.crashRecoveryManifest,
          !c.compactApplied,
        ].filter(Boolean).length
      : 0;
  const typicalPatternsDriftRisk: "low" | "moderate" | "high" =
    config.variant === "codebase"
      ? explorationGaps >= 3 || (!c.subagentIsolation && utilizationPct > 65)
        ? "high"
        : explorationGaps >= 1
          ? "moderate"
          : "low"
      : !c.pinCaseFacts && summarizationPasses > 0
        ? "high"
        : overBudget || !c.summaryFirstHeaders
          ? "moderate"
          : "low";

  const crashRecoverable = config.variant === "codebase" ? c.crashRecoveryManifest : c.pinCaseFacts;

  const brokenInvariants: {
    code: string;
    targetId?: ContextBudgeterNodeId;
    message: string;
  }[] = [];

  if (config.variant === "conversation") {
    if (!c.pinCaseFacts) {
      brokenInvariants.push({
        code: "UNPINNED_CASE_FACTS",
        targetId: "node_case_facts",
        message: "Exact IDs, dates, and amounts rely on lossy summarization.",
      });
    }
    if (!c.trimToolOutputs) {
      brokenInvariants.push({
        code: "VERBOSE_TOOL_OUTPUTS",
        targetId: "node_tool_outputs",
        message: "Raw multi-field tool payloads accumulate unbounded tokens.",
      });
    }
    if (!c.slidingWindowEnabled || c.slidingWindowTurns > HEALTHY_SLIDING_WINDOW_MAX_TURNS) {
      brokenInvariants.push({
        code: "UNBOUNDED_WINDOW",
        targetId: "node_sliding_window",
        message: "History and retrieved chunks grow without a tight sliding window.",
      });
    }
    if (c.registeredToolCount > HEALTHY_TOOL_LIMIT) {
      brokenInvariants.push({
        code: "TOOL_DEF_OVERHEAD",
        targetId: "node_tool_definitions",
        message: `${c.registeredToolCount} tool schemas consume ${toolDefsSharePct}% of active context.`,
      });
    }
    if (!c.summaryFirstHeaders) {
      brokenInvariants.push({
        code: "LOST_IN_MIDDLE",
        targetId: "node_lost_in_middle",
        message: `Key findings buried mid-prompt drop recall to ${middleRecallPct}%.`,
      });
    }
  } else {
    if (!c.subagentIsolation) {
      brokenInvariants.push({
        code: "NO_SUBAGENT_ISOLATION",
        targetId: "node_tool_outputs",
        message: "Verbose codebase search floods the coordinator window.",
      });
    }
    if (!c.scratchpadEnabled) {
      brokenInvariants.push({
        code: "NO_SCRATCHPAD",
        targetId: "node_exploration_artifacts",
        message: "Discoveries lack a persistent scratchpad outside chat history.",
      });
    }
    if (!c.phaseSummaryEnabled) {
      brokenInvariants.push({
        code: "NO_PHASE_SUMMARY",
        targetId: "node_lost_in_middle",
        message: "Phase transitions omit concise summary handoffs.",
      });
    }
    if (!c.crashRecoveryManifest) {
      brokenInvariants.push({
        code: "NO_RECOVERY_MANIFEST",
        targetId: "node_exploration_artifacts",
        message: "Crash or restart forces re-reading the entire codebase.",
      });
    }
    if (!c.compactApplied) {
      brokenInvariants.push({
        code: "NO_COMPACT",
        targetId: "node_sliding_window",
        message: "Extended discovery history has not been compacted via /compact.",
      });
    }
  }

  if (overBudget) {
    brokenInvariants.push({
      code: "OVER_BUDGET",
      targetId: "node_sliding_window",
      message: `Total ${totalTokens.toLocaleString()} tokens exceed ${config.windowBudgetTokens.toLocaleString()} budget.`,
    });
  }

  const status: "healthy" | "degraded" | "critical" =
    overBudget || brokenInvariants.length >= 3 || factIntegrityPct < 100
      ? "critical"
      : brokenInvariants.length >= 1
        ? "degraded"
        : "healthy";

  const headline =
    status === "healthy"
      ? `${utilizationPct}% budget used · ${factIntegrityPct}% exact fact recall`
      : status === "critical"
        ? overBudget
          ? `Window overflow (${utilizationPct}% of budget)`
          : `${brokenInvariants.length} context risks · ${middleRecallPct}% middle recall`
        : `${brokenInvariants.length} minor context gap (${utilizationPct}% used)`;

  const detail =
    status === "healthy"
      ? config.variant === "conversation"
        ? `Tool defs occupy ${toolDefsSharePct}%, sliding window keeps ${activeHistoryTurns} turns, and key findings stay front-loaded.`
        : "Discovery output stays isolated in subagents with scratchpad, phase summary, manifest recovery, and /compact applied."
      : (brokenInvariants[0]?.message ?? "Adjust context controls to stabilize recall.");

  return {
    totalTokens,
    budgetTokens: config.windowBudgetTokens,
    utilizationPct,
    overBudget,
    toolDefsTokens,
    toolDefsSharePct,
    toolOutputsTokens,
    historyTokens,
    retrievedTokens,
    activeHistoryTurns,
    retainedFactsCount,
    totalIntroducedFactsCount: factItems.length,
    factIntegrityPct,
    middleRecallPct,
    typicalPatternsDriftRisk,
    crashRecoverable,
    segments,
    factItems,
    attentionZones,
    brokenInvariants,
    status,
    headline,
    detail,
  };
}

function validatePatchValue(
  key: string,
  value: string | number | boolean | null,
): { ok: true; next: Partial<ContextBudgetControls> } | { ok: false; reason: string } {
  if (!Object.hasOwn(ContextBudgetControlsSchema.shape, key)) {
    return { ok: false, reason: `Unknown context control "${key}"` };
  }
  const fieldSchema =
    ContextBudgetControlsSchema.shape[key as keyof typeof ContextBudgetControlsSchema.shape];
  const parsed = fieldSchema.safeParse(value);
  if (!parsed.success) {
    return {
      ok: false,
      reason: `Invalid value for "${key}": ${parsed.error.issues[0]?.message ?? "type mismatch"}`,
    };
  }
  return { ok: true, next: { [key]: parsed.data } as Partial<ContextBudgetControls> };
}

function buildDiffFromReset(
  state: ContextWindowBudgeterState,
  config: ContextWindowBudgeterConfig,
): { field: string; from: string; to: string }[] {
  const base = config.presets.reset?.controls;
  if (!base) {
    return [];
  }
  const diffs: { field: string; from: string; to: string }[] = [];
  for (const key of Object.keys(base) as (keyof ContextBudgetControls)[]) {
    if (base[key] !== state.controls[key]) {
      diffs.push({
        field: key,
        from: String(base[key]),
        to: String(state.controls[key]),
      });
    }
  }
  return diffs.slice(0, 4);
}

export const engine: WidgetEngine<
  ContextWindowBudgeterConfig,
  ContextWindowBudgeterState,
  ContextWindowBudgeterAction
> = {
  kind: "context-window-budgeter",
  configSchema: ContextWindowBudgeterConfigSchema,
  commandSchema: TutorWidgetCommandSchema,

  init(config, presetId = "reset") {
    return buildPresetState(config, presetId);
  },

  reduce(state, action, config) {
    const atMs = action.atMs ?? 0;
    const lastIndex = config.steps.length - 1;
    switch (action.type) {
      case "next": {
        const nextIdx = Math.min(lastIndex, state.stepIndex + 1);
        return {
          ...state,
          stepIndex: nextIdx,
          playing: false,
          recentActions: recordAction(state.recentActions, "next", atMs, String(nextIdx)),
        };
      }
      case "prev": {
        const prevIdx = Math.max(0, state.stepIndex - 1);
        return {
          ...state,
          stepIndex: prevIdx,
          playing: false,
          recentActions: recordAction(state.recentActions, "prev", atMs, String(prevIdx)),
        };
      }
      case "play":
        return state.stepIndex >= lastIndex ? state : { ...state, playing: true };
      case "pause":
        return state.playing ? { ...state, playing: false } : state;
      case "tick": {
        if (!state.playing) {
          return state;
        }
        const nextIdx = state.stepIndex + 1;
        if (nextIdx >= lastIndex) {
          return { ...state, stepIndex: lastIndex, playing: false };
        }
        return { ...state, stepIndex: nextIdx };
      }
      case "reset":
        return buildPresetState(config, "reset", state.simplerViewActive);
      case "loadPreset": {
        if (!Object.hasOwn(config.presets, action.presetId)) {
          return state;
        }
        const next = buildPresetState(config, action.presetId, state.simplerViewActive);
        return {
          ...next,
          recentActions: recordAction(state.recentActions, "loadPreset", atMs, action.presetId),
        };
      }
      case "setStep": {
        const clamped = clampStep(action.stepIndex, config);
        return {
          ...state,
          stepIndex: clamped,
          playing: false,
          recentActions: recordAction(state.recentActions, "setStep", atMs, String(clamped)),
        };
      }
      case "setControl": {
        const validated = validatePatchValue(action.field, action.value);
        if (!validated.ok) {
          return state;
        }
        return {
          ...state,
          controls: { ...state.controls, ...validated.next },
          activePreset: null,
          recentActions: recordAction(
            state.recentActions,
            `control:${action.field}`,
            atMs,
            String(action.value),
          ),
        };
      }
      case "highlight": {
        if (!CONTEXT_BUDGETER_NODE_IDS.includes(action.nodeId as ContextBudgeterNodeId)) {
          return state;
        }
        return {
          ...state,
          focusTarget: { kind: "node", id: action.nodeId },
          recentActions: recordAction(state.recentActions, "highlight", atMs, action.nodeId),
        };
      }
      case "focusLines": {
        const file = config.files.find((f) => f.fileId === action.fileId);
        if (
          !file ||
          action.startLine < 1 ||
          action.endLine < action.startLine ||
          action.endLine > file.lines.length
        ) {
          return state;
        }
        const targetId = `${action.fileId}:${action.startLine}-${action.endLine}`;
        return {
          ...state,
          focusTarget: { kind: "lines", id: targetId },
          recentActions: recordAction(state.recentActions, "focusLines", atMs, targetId),
        };
      }
      case "clearFocus":
        return state.focusTarget ? { ...state, focusTarget: null } : state;
      case "setSimplerView":
        return state.simplerViewActive === action.active
          ? state
          : { ...state, simplerViewActive: action.active };
    }
  },

  applyTutorCommand(state, command, config): TutorCommandResult<ContextWindowBudgeterState> {
    const parsed = TutorWidgetCommandSchema.safeParse(command);
    if (!parsed.success) {
      return {
        nextState: state,
        label: "Rejected Tutor command",
        applied: false,
        reason: parsed.error.issues[0]?.message ?? "Invalid command",
      };
    }
    const cmd: TutorWidgetCommand = parsed.data;
    switch (cmd.type) {
      case "loadPreset": {
        if (!Object.hasOwn(config.presets, cmd.presetId)) {
          return {
            nextState: state,
            label: "Unknown preset",
            applied: false,
            reason: `Preset "${cmd.presetId}" does not exist in this Widget`,
          };
        }
        const presetLabel = config.presets[cmd.presetId]?.label ?? cmd.presetId;
        return {
          nextState: buildPresetState(config, cmd.presetId, state.simplerViewActive),
          label: `Loaded preset: ${presetLabel}`,
          applied: true,
        };
      }
      case "setStep": {
        if (cmd.stepIndex < 0 || cmd.stepIndex >= config.steps.length) {
          return {
            nextState: state,
            label: "Step out of range",
            applied: false,
            reason: `stepIndex ${cmd.stepIndex} outside 0..${config.steps.length - 1}`,
          };
        }
        return {
          nextState: { ...state, stepIndex: cmd.stepIndex, playing: false },
          label: `Jumped to step ${cmd.stepIndex + 1}`,
          applied: true,
        };
      }
      case "highlightNode": {
        if (!CONTEXT_BUDGETER_NODE_IDS.includes(cmd.nodeId as ContextBudgeterNodeId)) {
          return {
            nextState: state,
            label: "Unknown node",
            applied: false,
            reason: `Node "${cmd.nodeId}" does not exist in context-window-budgeter`,
          };
        }
        return {
          nextState: { ...state, focusTarget: { kind: "node", id: cmd.nodeId } },
          label: `Highlighted ${getContextNodeLabel(cmd.nodeId as ContextBudgeterNodeId)}`,
          applied: true,
        };
      }
      case "focusLineRange": {
        const file = config.files.find((f) => f.fileId === cmd.fileId);
        if (!file) {
          return {
            nextState: state,
            label: "Unknown file",
            applied: false,
            reason: `File "${cmd.fileId}" does not exist in this Widget`,
          };
        }
        if (cmd.endLine > file.lines.length) {
          return {
            nextState: state,
            label: "Line range out of bounds",
            applied: false,
            reason: `Line ${cmd.endLine} exceeds ${file.filename} length (${file.lines.length})`,
          };
        }
        return {
          nextState: {
            ...state,
            focusTarget: { kind: "lines", id: `${cmd.fileId}:${cmd.startLine}-${cmd.endLine}` },
          },
          label: `Focused ${file.filename} L${cmd.startLine}-${cmd.endLine}`,
          applied: true,
        };
      }
      case "showSimplerView":
        return {
          nextState: { ...state, simplerViewActive: cmd.active },
          label: cmd.active ? "Switched to Simpler View" : "Returned to full view",
          applied: true,
        };
      case "applyConfigPatch": {
        const staged: Partial<ContextBudgetControls> = {};
        for (const [key, value] of Object.entries(cmd.patch)) {
          const validated = validatePatchValue(key, value);
          if (!validated.ok) {
            return {
              nextState: state,
              label: "Rejected config patch",
              applied: false,
              reason: validated.reason,
            };
          }
          Object.assign(staged, validated.next);
        }
        return {
          nextState: {
            ...state,
            controls: { ...state.controls, ...staged },
            activePreset: null,
          },
          label: `Updated ${Object.keys(staged).join(", ")}`,
          applied: true,
        };
      }
    }
  },

  serializeForTutor(state, config, mode: WidgetMode): WidgetStateSnapshot {
    const metrics = computeContextMetrics(state, config);
    const snapshot: WidgetStateSnapshot = {
      widgetId: config.widgetId,
      engineKind: "context-window-budgeter",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary: truncate(
        `${config.variant}: ${metrics.totalTokens}/${metrics.budgetTokens} tok (${metrics.utilizationPct}%), facts ${metrics.factIntegrityPct}%, mid-recall ${metrics.middleRecallPct}%`,
        220,
      ),
      metrics: {
        usedTok: metrics.totalTokens,
        budgetTok: metrics.budgetTokens,
        utilPct: metrics.utilizationPct,
        toolDefsPct: metrics.toolDefsSharePct,
        factsPct: metrics.factIntegrityPct,
        midRecallPct: metrics.middleRecallPct,
        drift: metrics.typicalPatternsDriftRisk,
      },
      brokenInvariants: metrics.brokenInvariants.slice(0, 3).map((inv) => ({
        code: inv.code,
        ...(inv.targetId ? { targetId: inv.targetId } : {}),
        message: truncate(inv.message, 80),
      })),
      diffFromInitial: buildDiffFromReset(state, config),
      ...(state.focusTarget
        ? {
            focusTarget: {
              kind: state.focusTarget.kind,
              id: truncate(state.focusTarget.id, 60),
            },
          }
        : {}),
      recentActions: state.recentActions.slice(-2).map((act) => ({
        type: act.type,
        ...(act.target ? { target: truncate(act.target, 32) } : {}),
        atMs: act.atMs,
      })),
      tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
    };

    // Defensive cap enforcement so extreme configs never exceed 400 tokens.
    if (estimateSnapshotTokens(snapshot) > MAX_TUTOR_SNAPSHOT_TOKENS) {
      return {
        ...snapshot,
        brokenInvariants: snapshot.brokenInvariants.slice(0, 1),
        diffFromInitial: snapshot.diffFromInitial.slice(0, 2),
        recentActions: [],
      };
    }
    return snapshot;
  },

  evaluateGoal(state, goalSpec: BreakFixGoalSpec, config): GoalEvaluationResult {
    const metrics = computeContextMetrics(state, config);
    const diagnostics: string[] = [];

    for (const check of goalSpec.checks) {
      if (check.field && Object.hasOwn(state.controls, check.field)) {
        const key = check.field as keyof ContextBudgetControls;
        const actual = state.controls[key];
        if (typeof check.expected === "number" && typeof actual === "number") {
          // For upper-bounded thresholds like registeredToolCount / slidingWindowTurns, actual <= expected passes.
          if (actual > check.expected) {
            diagnostics.push(`${check.code}: ${key} is ${actual} (must be <= ${check.expected})`);
          }
        } else if (check.expected !== undefined && actual !== check.expected) {
          diagnostics.push(
            `${check.code}: ${key} is ${String(actual)} (expected ${String(check.expected)})`,
          );
        }
      } else if (check.code === "WITHIN_BUDGET" && metrics.overBudget) {
        diagnostics.push(
          `${check.code}: context uses ${metrics.totalTokens} tokens (> ${metrics.budgetTokens})`,
        );
      }
    }

    if (metrics.overBudget && !diagnostics.some((d) => d.startsWith("WITHIN_BUDGET"))) {
      diagnostics.push(
        `WITHIN_BUDGET: total ${metrics.totalTokens} tokens exceed ${metrics.budgetTokens}`,
      );
    }

    const total = Math.max(1, goalSpec.checks.length);
    const failing = Math.min(total, diagnostics.length);
    return {
      passed: diagnostics.length === 0,
      score: Math.round(((total - failing) / total) * 100) / 100,
      diagnostics,
    };
  },

  describeForA11y(state, config) {
    const metrics = computeContextMetrics(state, config);
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return `${config.title}. Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.label ?? ""}. Using ${metrics.totalTokens.toLocaleString()} of ${metrics.budgetTokens.toLocaleString()} tokens (${metrics.utilizationPct}%). Tool definitions use ${metrics.toolDefsSharePct}%. Exact fact integrity is ${metrics.factIntegrityPct}%, middle-position recall is ${metrics.middleRecallPct}%, and status is ${metrics.status}.`;
  },

  listValidTargets(config): WidgetValidTargets {
    return {
      nodeIds: [...CONTEXT_BUDGETER_NODE_IDS],
      fileIds: config.files.map((f) => f.fileId),
      presetIds: Object.keys(config.presets),
      maxStepIndex: config.steps.length - 1,
    };
  },
};
