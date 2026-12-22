/**
 * batch-vs-realtime-calculator — pure deterministic Widget engine (ADR-0001).
 *
 * Strictly scoped to CCAR-F Task 4.5 architectural trade-offs:
 * blocking vs async SLA fit, multi-turn restrictions, 24h window + retry buffer cadence,
 * custom_id correlation, selective failed-item retry, and pre-batch sync sample checks.
 * ZERO §17 token-pricing or cache-TTL math.
 */

import {
  type BreakFixGoalSpec,
  type GoalEvaluationResult,
  type TutorCommandResult,
  type TutorWidgetCommand,
  TutorWidgetCommandSchema,
  type WidgetEngine,
  type WidgetMode,
  type WidgetStateSnapshot,
  type WidgetValidTargets,
} from "@/widgets/contract";
import {
  type BatchConsequence,
  type BatchRecordedAction,
  type BatchSettingField,
  type BatchSettings,
  BatchSettingsSchema,
  type BatchVsRealtimeAction,
  type BatchVsRealtimeConfig,
  BatchVsRealtimeConfigSchema,
  type BatchVsRealtimeState,
  MAX_BATCH_WINDOW_HOURS,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

function clampStep(index: number, config: BatchVsRealtimeConfig): number {
  return Math.max(0, Math.min(config.steps.length - 1, index));
}

function settingsFromPreset(config: BatchVsRealtimeConfig, presetId: string): BatchSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  if (!preset) {
    throw new Error(`batch-vs-realtime-calculator: preset "${presetId}" missing`);
  }
  return {
    preMergeLane: preset.preMergeLane,
    multiTurnLane: preset.multiTurnLane,
    overnightLane: preset.overnightLane,
    cadenceHours: preset.cadenceHours,
    correlationMode: preset.correlationMode,
    retryPolicy: preset.retryPolicy,
    preBatchSyncSample: preset.preBatchSyncSample,
    chunkOversizedDocs: preset.chunkOversizedDocs,
  };
}

function recordAction(
  prev: readonly BatchRecordedAction[],
  type: string,
  target: string | undefined,
  atMs: number | undefined,
): readonly BatchRecordedAction[] {
  const entry: BatchRecordedAction = {
    type,
    ...(target ? { target: target.slice(0, 48) } : {}),
    atMs: Math.max(0, Math.round(atMs ?? 0)),
  };
  return [...prev, entry].slice(-MAX_RECENT_ACTIONS);
}

function makeInitialState(
  config: BatchVsRealtimeConfig,
  presetId = RESET_PRESET_ID,
): BatchVsRealtimeState {
  const resolvedId = presetId in config.presets ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: preset ? preset.stepIndex : config.initialStepIndex,
    settings: settingsFromPreset(config, resolvedId),
    activePreset: preset ? resolvedId : null,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function describeConsequence(
  state: BatchVsRealtimeState,
  config: BatchVsRealtimeConfig,
): BatchConsequence {
  const s = state.settings;
  const worstCaseHours = s.cadenceHours + MAX_BATCH_WINDOW_HOURS + config.retryBufferHours;
  const slaHeadroomHours = config.slaWindowHours - worstCaseHours;
  const costClassLabel =
    s.overnightLane === "batch"
      ? "Async lane uses ~50% lower cost class (conceptual)"
      : "Full synchronous cost class on async workload";

  if (s.preMergeLane === "batch") {
    return {
      status: "blocking_sla_violation",
      headline: "Blocking pre-merge check routed to Message Batches (up to 24h wait)",
      detail:
        "Message Batches has no guaranteed latency SLA and can take up to 24 hours. Keep blocking PR/CI gates on the synchronous Messages API.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.multiTurnLane === "batch") {
    return {
      status: "multi_turn_unsupported",
      headline: "Multi-turn tool workflow cannot pause inside a single batch request",
      detail:
        "Message Batches executes independent single-turn requests. Multi-turn client tool loops belong on the synchronous API.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.correlationMode === "array_index_order") {
    return {
      status: "order_corruption",
      headline: "Results correlated by array index — unordered .jsonl breaks mapping",
      detail:
        "Batch output lines are not guaranteed to match submission order. Key every request and result map by unique custom_id.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.overnightLane === "batch" && slaHeadroomHours < 0) {
    return {
      status: "sla_cadence_miss",
      headline: `Cadence exceeds SLA by ${Math.abs(slaHeadroomHours)}h (${worstCaseHours}h worst-case vs ${config.slaWindowHours}h SLA)`,
      detail:
        "Submission interval + 24-hour max batch processing window + retry buffer must fit inside your SLA deadline. Submit more frequently.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.overnightLane === "batch" && s.retryPolicy === "resubmit_entire_batch") {
    return {
      status: "full_batch_waste",
      headline: "Entire batch resubmitted when only a subset of custom_ids failed",
      detail:
        "Filter result.type !== 'succeeded' and selectively resubmit only failed custom_ids instead of duplicating completed work.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.overnightLane === "batch" && !s.preBatchSyncSample) {
    return {
      status: "unvalidated_prompt_risk",
      headline: "Bulk batch submitted without validating prompt on a small sync sample",
      detail:
        "Always test and refine extraction prompts synchronously on a small representative sample before queuing thousands of async documents.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.overnightLane === "batch" && !s.chunkOversizedDocs) {
    return {
      status: "oversized_retry_loop",
      headline: "Oversized failed items retried verbatim without chunking",
      detail:
        "Documents that exceed context limits will fail again if retried unchanged. Apply targeted chunking/modification before selective retry.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  if (s.overnightLane === "sync") {
    return {
      status: "sync_for_async_waste",
      headline: "Non-blocking bulk workload running synchronously instead of Batch lane",
      detail:
        "Because overnight extraction tolerates async completion within the 24-hour window, routing it to Message Batches captures its lower cost class.",
      worstCaseHours,
      slaHeadroomHours,
      costClassLabel,
      healthy: false,
    };
  }

  return {
    status: "healthy",
    headline: "Hybrid Sync + Batch architecture satisfies SLA and correlation contracts",
    detail:
      "Blocking and multi-turn flows stay on Sync; overnight async work runs via Message Batches with custom_id mapping, sync pre-validation, and selective retries.",
    worstCaseHours,
    slaHeadroomHours,
    costClassLabel,
    healthy: true,
  };
}

function brokenInvariants(state: BatchVsRealtimeState, config: BatchVsRealtimeConfig) {
  const s = state.settings;
  const items: { code: string; targetId?: string; message: string }[] = [];
  const laneNode = config.nodes[0]?.id;
  const cadenceNode = config.nodes[1]?.id ?? laneNode;
  const mapNode = config.nodes[2]?.id ?? cadenceNode;
  const retryNode = config.nodes[3]?.id ?? mapNode;
  const headroom =
    config.slaWindowHours - (s.cadenceHours + MAX_BATCH_WINDOW_HOURS + config.retryBufferHours);

  if (s.preMergeLane === "batch") {
    items.push({
      code: "SYNC_PREMERGE",
      targetId: laneNode,
      message: "Blocking pre-merge check routed to async Batch lane",
    });
  }
  if (s.multiTurnLane === "batch") {
    items.push({
      code: "SYNC_MULTITURN",
      targetId: laneNode,
      message: "Multi-turn tool workflow routed to Batch lane",
    });
  }
  if (s.overnightLane === "sync") {
    items.push({
      code: "BATCH_OVERNIGHT",
      targetId: laneNode,
      message: "Async overnight workload not using Message Batches",
    });
  }
  if (s.overnightLane === "batch" && headroom < 0) {
    items.push({
      code: "CADENCE_SLA",
      targetId: cadenceNode,
      message: "Cadence + 24h window + retry buffer exceeds SLA",
    });
  }
  if (s.correlationMode === "array_index_order") {
    items.push({
      code: "CUSTOM_ID_CORRELATION",
      targetId: mapNode,
      message: "Assumes ordered batch output instead of custom_id",
    });
  }
  if (s.retryPolicy === "resubmit_entire_batch") {
    items.push({
      code: "SELECTIVE_RETRY",
      targetId: retryNode,
      message: "Resubmits entire batch instead of failed custom_ids",
    });
  }
  return items;
}

function diffFromReset(state: BatchVsRealtimeState, config: BatchVsRealtimeConfig) {
  const base = config.presets[RESET_PRESET_ID];
  if (!base) return [];
  const fields: BatchSettingField[] = [
    "preMergeLane",
    "multiTurnLane",
    "overnightLane",
    "cadenceHours",
    "correlationMode",
    "retryPolicy",
    "preBatchSyncSample",
    "chunkOversizedDocs",
  ];
  const diffs: { field: string; from: string; to: string }[] = [];
  for (const field of fields) {
    if (base[field] !== state.settings[field]) {
      diffs.push({ field, from: String(base[field]), to: String(state.settings[field]) });
    }
  }
  return diffs.slice(0, 4);
}

function isValidLineRange(
  config: BatchVsRealtimeConfig,
  fileId: string,
  startLine: number,
  endLine: number,
): boolean {
  const file = config.files.find((f) => f.fileId === fileId);
  if (!file) return false;
  return startLine >= 1 && endLine >= startLine && endLine <= file.lines.length;
}

export const engine: WidgetEngine<
  BatchVsRealtimeConfig,
  BatchVsRealtimeState,
  BatchVsRealtimeAction
> & {
  describeConsequence: typeof describeConsequence;
} = {
  kind: "batch-vs-realtime-calculator",
  configSchema: BatchVsRealtimeConfigSchema,
  commandSchema: TutorWidgetCommandSchema,

  init(config, presetId) {
    return makeInitialState(config, presetId);
  },

  reduce(state, action, config) {
    const lastIndex = config.steps.length - 1;
    switch (action.type) {
      case "next":
        return {
          ...state,
          stepIndex: clampStep(state.stepIndex + 1, config),
          playing: false,
          recentActions: recordAction(state.recentActions, "next", undefined, action.atMs),
        };
      case "prev":
        return {
          ...state,
          stepIndex: clampStep(state.stepIndex - 1, config),
          playing: false,
          recentActions: recordAction(state.recentActions, "prev", undefined, action.atMs),
        };
      case "play": {
        const restart = state.stepIndex >= lastIndex;
        return {
          ...state,
          stepIndex: restart ? 0 : state.stepIndex,
          playing: true,
          recentActions: recordAction(state.recentActions, "play", undefined, action.atMs),
        };
      }
      case "pause":
        return state.playing
          ? {
              ...state,
              playing: false,
              recentActions: recordAction(state.recentActions, "pause", undefined, action.atMs),
            }
          : state;
      case "tick": {
        if (!state.playing) return state;
        const nextIndex = state.stepIndex + 1;
        if (nextIndex >= lastIndex) {
          return { ...state, stepIndex: lastIndex, playing: false };
        }
        return { ...state, stepIndex: nextIndex };
      }
      case "reset":
        return {
          ...makeInitialState(config, RESET_PRESET_ID),
          simplerViewActive: state.simplerViewActive,
          recentActions: recordAction(state.recentActions, "reset", "reset", action.atMs),
        };
      case "loadPreset":
        if (!(action.presetId in config.presets)) return state;
        return {
          ...makeInitialState(config, action.presetId),
          simplerViewActive: state.simplerViewActive,
          recentActions: recordAction(
            state.recentActions,
            "loadPreset",
            action.presetId,
            action.atMs,
          ),
        };
      case "setStep": {
        const clamped = clampStep(action.stepIndex, config);
        return {
          ...state,
          stepIndex: clamped,
          playing: false,
          recentActions: recordAction(state.recentActions, "setStep", String(clamped), action.atMs),
        };
      }
      case "setSetting": {
        const candidate = { ...state.settings, [action.field]: action.value };
        const parsed = BatchSettingsSchema.safeParse(candidate);
        if (!parsed.success) return state;
        return {
          ...state,
          settings: parsed.data,
          activePreset: null,
          recentActions: recordAction(
            state.recentActions,
            "setSetting",
            `${action.field}=${String(action.value)}`,
            action.atMs,
          ),
        };
      }
      case "highlight":
        if (!config.nodes.some((n) => n.id === action.nodeId)) return state;
        return {
          ...state,
          focusTarget: { kind: "node", id: action.nodeId },
          recentActions: recordAction(state.recentActions, "highlight", action.nodeId, action.atMs),
        };
      case "focusLines": {
        if (!isValidLineRange(config, action.fileId, action.startLine, action.endLine)) {
          return state;
        }
        const id = `${action.fileId}:${action.startLine}-${action.endLine}`;
        return {
          ...state,
          focusTarget: { kind: "lines", id },
          recentActions: recordAction(state.recentActions, "focusLines", id, action.atMs),
        };
      }
      case "clearFocus":
        return state.focusTarget ? { ...state, focusTarget: null } : state;
      case "setSimplerView":
        return state.simplerViewActive === action.active
          ? state
          : {
              ...state,
              simplerViewActive: action.active,
              recentActions: recordAction(
                state.recentActions,
                "setSimplerView",
                String(action.active),
                action.atMs,
              ),
            };
    }
  },

  applyTutorCommand(
    state,
    command: TutorWidgetCommand,
    config,
  ): TutorCommandResult<BatchVsRealtimeState> {
    const parsed = TutorWidgetCommandSchema.safeParse(command);
    if (!parsed.success) {
      return {
        nextState: state,
        label: "Rejected command",
        applied: false,
        reason: parsed.error.message,
      };
    }
    const cmd = parsed.data;
    switch (cmd.type) {
      case "highlightNode":
        if (!config.nodes.some((n) => n.id === cmd.nodeId)) {
          return {
            nextState: state,
            label: "Rejected highlight",
            applied: false,
            reason: `Unknown node "${cmd.nodeId}"`,
          };
        }
        return {
          nextState: this.reduce(state, { type: "highlight", nodeId: cmd.nodeId }, config),
          label: `Highlighted ${cmd.nodeId}`,
          applied: true,
        };
      case "focusLineRange":
        if (!isValidLineRange(config, cmd.fileId, cmd.startLine, cmd.endLine)) {
          return {
            nextState: state,
            label: "Rejected line focus",
            applied: false,
            reason: `Invalid line range ${cmd.fileId}:${cmd.startLine}-${cmd.endLine}`,
          };
        }
        return {
          nextState: this.reduce(
            state,
            {
              type: "focusLines",
              fileId: cmd.fileId,
              startLine: cmd.startLine,
              endLine: cmd.endLine,
            },
            config,
          ),
          label: `Focused ${cmd.fileId}:${cmd.startLine}-${cmd.endLine}`,
          applied: true,
        };
      case "loadPreset":
        if (!(cmd.presetId in config.presets)) {
          return {
            nextState: state,
            label: "Rejected preset",
            applied: false,
            reason: `Unknown preset "${cmd.presetId}"`,
          };
        }
        return {
          nextState: this.reduce(state, { type: "loadPreset", presetId: cmd.presetId }, config),
          label: `Loaded preset ${cmd.presetId}`,
          applied: true,
        };
      case "setStep":
        if (cmd.stepIndex < 0 || cmd.stepIndex >= config.steps.length) {
          return {
            nextState: state,
            label: "Rejected step",
            applied: false,
            reason: `Step ${cmd.stepIndex} out of range`,
          };
        }
        return {
          nextState: this.reduce(state, { type: "setStep", stepIndex: cmd.stepIndex }, config),
          label: `Jumped to step ${cmd.stepIndex + 1}`,
          applied: true,
        };
      case "showSimplerView":
        return {
          nextState: this.reduce(state, { type: "setSimplerView", active: cmd.active }, config),
          label: cmd.active ? "Switched to Simpler View" : "Returned to full view",
          applied: true,
        };
      case "applyConfigPatch": {
        const candidate: Record<string, unknown> = { ...state.settings, ...cmd.patch };
        const validated = BatchSettingsSchema.safeParse(candidate);
        if (!validated.success) {
          return {
            nextState: state,
            label: "Rejected patch",
            applied: false,
            reason: validated.error.message,
          };
        }
        return {
          nextState: {
            ...state,
            settings: validated.data,
            activePreset: null,
            recentActions: recordAction(state.recentActions, "applyConfigPatch", undefined, 0),
          },
          label: "Updated batch routing settings",
          applied: true,
        };
      }
    }
  },

  serializeForTutor(
    state: BatchVsRealtimeState,
    config: BatchVsRealtimeConfig,
    mode: WidgetMode,
  ): WidgetStateSnapshot {
    const consequence = describeConsequence(state, config);
    const broken = brokenInvariants(state, config).slice(0, 3);
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return {
      widgetId: config.widgetId,
      engineKind: "batch-vs-realtime-calculator",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary:
        `${consequence.status}; worstCase ${consequence.worstCaseHours}h vs SLA ${config.slaWindowHours}h; step ${state.stepIndex + 1}: ${step?.title ?? ""}`.slice(
          0,
          240,
        ),
      metrics: {
        worstCaseHours: consequence.worstCaseHours,
        slaHeadroomHours: consequence.slaHeadroomHours,
        cadenceHours: state.settings.cadenceHours,
        customId: state.settings.correlationMode === "custom_id",
      },
      brokenInvariants: broken,
      diffFromInitial: diffFromReset(state, config),
      ...(state.focusTarget
        ? {
            focusTarget: {
              kind: state.focusTarget.kind,
              id: state.focusTarget.id,
            },
          }
        : {}),
      recentActions: [...state.recentActions].slice(-MAX_RECENT_ACTIONS),
      tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
    };
  },

  evaluateGoal(state: BatchVsRealtimeState, goalSpec: BreakFixGoalSpec): GoalEvaluationResult {
    const diagnostics: string[] = [];
    let passed = 0;
    for (const check of goalSpec.checks) {
      const field = check.field as BatchSettingField | undefined;
      if (!field || !(field in state.settings)) {
        diagnostics.push(`${check.code}: unknown check field`);
        continue;
      }
      if (state.settings[field] === check.expected) {
        passed += 1;
      } else {
        diagnostics.push(`${check.code}: ${check.description}`);
      }
    }
    const total = goalSpec.checks.length;
    return {
      passed: diagnostics.length === 0,
      score: total === 0 ? 1 : passed / total,
      diagnostics,
    };
  },

  describeForA11y(state, config) {
    const consequence = describeConsequence(state, config);
    return `Batch vs Realtime Architecture Calculator (${config.scenarioLabel}). ${consequence.headline}. Worst-case completion ${consequence.worstCaseHours} hours against ${config.slaWindowHours}-hour SLA.`;
  },

  listValidTargets(config): WidgetValidTargets {
    return {
      nodeIds: config.nodes.map((n) => n.id),
      fileIds: config.files.map((f) => f.fileId),
      presetIds: Object.keys(config.presets),
      maxStepIndex: config.steps.length - 1,
    };
  },

  describeConsequence,
};
