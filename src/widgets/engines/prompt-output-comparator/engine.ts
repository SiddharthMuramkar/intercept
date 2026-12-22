/**
 * prompt-output-comparator — pure deterministic Widget engine (ADR-0001).
 *
 * Compares baseline vs refined prompt strategies across golden eval cases with lazy
 * diff rendering (`@pierre/diffs` in view.tsx). No React, no I/O, no clocks.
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
  type CaseEvaluation,
  type ComparatorConsequence,
  type ComparatorFocusTarget,
  type ComparatorRecordedAction,
  type ComparatorStatus,
  DIFF_STYLES,
  type DiffStyle,
  type PromptOutputComparatorAction,
  type PromptOutputComparatorConfig,
  PromptOutputComparatorConfigSchema,
  type PromptOutputComparatorState,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

function clampStep(index: number, config: PromptOutputComparatorConfig): number {
  return Math.max(0, Math.min(config.steps.length - 1, index));
}

function togglesFromPreset(
  config: PromptOutputComparatorConfig,
  presetId: string,
): Record<string, boolean> {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  if (!preset) {
    throw new Error(`prompt-output-comparator: preset "${presetId}" missing`);
  }
  const result: Record<string, boolean> = {};
  for (const toggle of config.toggles) {
    result[toggle.field] = preset.toggles[toggle.field] ?? false;
  }
  return result;
}

function recordAction(
  prev: readonly ComparatorRecordedAction[],
  type: string,
  target: string | undefined,
  atMs: number | undefined,
): readonly ComparatorRecordedAction[] {
  const entry: ComparatorRecordedAction = {
    type,
    ...(target ? { target: target.slice(0, 48) } : {}),
    atMs: Math.max(0, Math.round(atMs ?? 0)),
  };
  return [...prev, entry].slice(-MAX_RECENT_ACTIONS);
}

function makeInitialState(
  config: PromptOutputComparatorConfig,
  presetId = RESET_PRESET_ID,
): PromptOutputComparatorState {
  const resolvedId = presetId in config.presets ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: preset ? preset.stepIndex : config.initialStepIndex,
    toggles: togglesFromPreset(config, resolvedId),
    diffStyle: preset?.diffStyle ?? "split",
    activePreset: preset ? resolvedId : null,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

export function evaluateCases(
  state: PromptOutputComparatorState,
  config: PromptOutputComparatorConfig,
): readonly CaseEvaluation[] {
  return config.evalCases.map((evalCase) => {
    const passed = evalCase.requiredFields.every((field) => {
      const def = config.toggles.find((t) => t.field === field);
      const expected = def ? def.healthy : true;
      return state.toggles[field] === expected;
    });
    if (passed) {
      return {
        id: evalCase.id,
        label: evalCase.label,
        category: evalCase.category,
        passed: true,
        outcome: "pass",
        note: evalCase.fixedNote,
      };
    }
    const outcome = evalCase.baselineVerdict === "pass" ? "fail" : evalCase.baselineVerdict;
    return {
      id: evalCase.id,
      label: evalCase.label,
      category: evalCase.category,
      passed: false,
      outcome,
      note: evalCase.baselineNote,
    };
  });
}

function describeConsequence(
  state: PromptOutputComparatorState,
  config: PromptOutputComparatorConfig,
): ComparatorConsequence {
  const cases = evaluateCases(state, config);
  const passedCount = cases.filter((c) => c.passed).length;
  const falsePositiveCount = cases.filter((c) => c.outcome === "false_positive").length;
  const formatDriftCount = cases.filter((c) => c.outcome === "format_drift").length;
  const missedCount = cases.filter((c) => c.outcome === "missed_bug").length;
  const totalCount = cases.length;

  let status: ComparatorStatus = "healthy";
  let headline = `All ${totalCount}/${totalCount} golden cases passing`;
  let detail =
    "Prompt rules satisfy precision, formatting, and review criteria with zero regressions.";

  if (falsePositiveCount > 0) {
    status = "noisy_false_positives";
    headline = `${falsePositiveCount} false positive${falsePositiveCount === 1 ? "" : "s"} eroding trust`;
    detail =
      "Vague criteria or noisy categories still flag harmless code. Tighten report/skip rules or disable noisy checks while tuning.";
  } else if (formatDriftCount > 0) {
    status = "format_drift";
    headline = `${formatDriftCount} case${formatDriftCount === 1 ? "" : "s"} drifted from target output format`;
    detail =
      "Prose alone allows inconsistent fields or phrasing across layouts. Add targeted few-shot examples.";
  } else if (missedCount > 0 || passedCount < totalCount) {
    status = "missed_defects";
    headline = `${totalCount - passedCount} golden case${totalCount - passedCount === 1 ? "" : "s"} still failing`;
    detail =
      "Enable the remaining prompt or review pass controls to catch subtle cross-file and severity defects.";
  }

  return {
    status,
    headline,
    detail,
    passedCount,
    totalCount,
    falsePositiveCount,
    healthy: passedCount === totalCount,
    cases,
  };
}

function buildEffectiveCandidatePrompt(
  state: PromptOutputComparatorState,
  config: PromptOutputComparatorConfig,
): string {
  const extraLines = config.toggles
    .filter((t) => state.toggles[t.field] === t.healthy && t.promptSnippetAdded)
    .map((t) => t.promptSnippetAdded as string);
  if (extraLines.length === 0) {
    return config.baselinePrompt;
  }
  const hasAllHealthy = config.toggles.every((t) => state.toggles[t.field] === t.healthy);
  if (hasAllHealthy) {
    return config.candidatePrompt;
  }
  return `${config.baselinePrompt}\n\n# Active additions\n${extraLines.join("\n")}`;
}

function brokenInvariants(
  state: PromptOutputComparatorState,
  config: PromptOutputComparatorConfig,
) {
  return config.toggles
    .filter((t) => state.toggles[t.field] !== t.healthy)
    .map((t) => ({
      code: t.invariantCode,
      targetId: t.targetNodeId,
      message: t.invariantMessage.slice(0, 120),
    }));
}

function diffFromReset(state: PromptOutputComparatorState, config: PromptOutputComparatorConfig) {
  const base = config.presets[RESET_PRESET_ID];
  if (!base) return [];
  const diffs: { field: string; from: string; to: string }[] = [];
  for (const toggle of config.toggles) {
    const fromVal = base.toggles[toggle.field] ?? false;
    const toVal = state.toggles[toggle.field] ?? false;
    if (fromVal !== toVal) {
      diffs.push({ field: toggle.field, from: String(fromVal), to: String(toVal) });
    }
  }
  if (base.diffStyle !== state.diffStyle) {
    diffs.push({ field: "diffStyle", from: base.diffStyle, to: state.diffStyle });
  }
  return diffs.slice(0, 4);
}

function isValidLineRange(
  config: PromptOutputComparatorConfig,
  fileId: string,
  startLine: number,
  endLine: number,
): boolean {
  const file = config.files.find((f) => f.fileId === fileId);
  if (!file) return false;
  return startLine >= 1 && endLine >= startLine && endLine <= file.lines.length;
}

export const engine: WidgetEngine<
  PromptOutputComparatorConfig,
  PromptOutputComparatorState,
  PromptOutputComparatorAction
> & {
  describeConsequence: typeof describeConsequence;
  buildEffectiveCandidatePrompt: typeof buildEffectiveCandidatePrompt;
} = {
  kind: "prompt-output-comparator",
  configSchema: PromptOutputComparatorConfigSchema,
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
      case "loadPreset": {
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
      }
      case "setStep": {
        const clamped = clampStep(action.stepIndex, config);
        return {
          ...state,
          stepIndex: clamped,
          playing: false,
          recentActions: recordAction(state.recentActions, "setStep", String(clamped), action.atMs),
        };
      }
      case "setToggle": {
        const valid = config.toggles.some((t) => t.field === action.field);
        if (!valid) return state;
        return {
          ...state,
          toggles: { ...state.toggles, [action.field]: action.value },
          activePreset: null,
          recentActions: recordAction(
            state.recentActions,
            "setToggle",
            `${action.field}=${action.value}`,
            action.atMs,
          ),
        };
      }
      case "setDiffStyle":
        return {
          ...state,
          diffStyle: action.diffStyle,
          recentActions: recordAction(
            state.recentActions,
            "setDiffStyle",
            action.diffStyle,
            action.atMs,
          ),
        };
      case "highlight": {
        if (!config.nodes.some((n) => n.id === action.nodeId)) return state;
        const focusTarget: ComparatorFocusTarget = { kind: "node", id: action.nodeId };
        return {
          ...state,
          focusTarget,
          recentActions: recordAction(state.recentActions, "highlight", action.nodeId, action.atMs),
        };
      }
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
  ): TutorCommandResult<PromptOutputComparatorState> {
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
      case "highlightNode": {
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
      }
      case "focusLineRange": {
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
      }
      case "loadPreset": {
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
      }
      case "setStep": {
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
      }
      case "showSimplerView":
        return {
          nextState: this.reduce(state, { type: "setSimplerView", active: cmd.active }, config),
          label: cmd.active ? "Switched to Simpler View" : "Returned to full view",
          applied: true,
        };
      case "applyConfigPatch": {
        const nextToggles = { ...state.toggles };
        let nextDiffStyle: DiffStyle = state.diffStyle;
        for (const [key, value] of Object.entries(cmd.patch)) {
          if (key === "diffStyle") {
            if (typeof value !== "string" || !DIFF_STYLES.includes(value as DiffStyle)) {
              return {
                nextState: state,
                label: "Rejected patch",
                applied: false,
                reason: `Invalid diffStyle value "${String(value)}"`,
              };
            }
            nextDiffStyle = value as DiffStyle;
            continue;
          }
          if (!config.toggles.some((t) => t.field === key) || typeof value !== "boolean") {
            return {
              nextState: state,
              label: "Rejected patch",
              applied: false,
              reason: `Invalid patch entry "${key}"`,
            };
          }
          nextToggles[key] = value;
        }
        return {
          nextState: {
            ...state,
            toggles: nextToggles,
            diffStyle: nextDiffStyle,
            activePreset: null,
            recentActions: recordAction(state.recentActions, "applyConfigPatch", undefined, 0),
          },
          label: "Updated comparator settings",
          applied: true,
        };
      }
    }
  },

  serializeForTutor(
    state: PromptOutputComparatorState,
    config: PromptOutputComparatorConfig,
    mode: WidgetMode,
  ): WidgetStateSnapshot {
    const consequence = describeConsequence(state, config);
    const broken = brokenInvariants(state, config).slice(0, 3);
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return {
      widgetId: config.widgetId,
      engineKind: "prompt-output-comparator",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary:
        `${consequence.passedCount}/${consequence.totalCount} passing (${consequence.status}); step ${state.stepIndex + 1}: ${step?.title ?? ""}`.slice(
          0,
          240,
        ),
      metrics: {
        passed: consequence.passedCount,
        total: consequence.totalCount,
        falsePositives: consequence.falsePositiveCount,
        diffStyle: state.diffStyle,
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

  evaluateGoal(
    state: PromptOutputComparatorState,
    goalSpec: BreakFixGoalSpec,
    config: PromptOutputComparatorConfig,
  ): GoalEvaluationResult {
    const diagnostics: string[] = [];
    let passed = 0;
    for (const check of goalSpec.checks) {
      if (check.field === "diffStyle") {
        if (state.diffStyle === check.expected) {
          passed += 1;
        } else {
          diagnostics.push(`${check.code}: diffStyle must be "${String(check.expected)}"`);
        }
        continue;
      }
      if (check.field) {
        const def = config.toggles.find((t) => t.field === check.field);
        const expected =
          typeof check.expected === "boolean" ? check.expected : (def?.healthy ?? true);
        if (state.toggles[check.field] === expected) {
          passed += 1;
        } else {
          diagnostics.push(`${check.code}: ${check.description}`);
        }
        continue;
      }
      diagnostics.push(`${check.code}: missing check field`);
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
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return `Prompt Output Comparator (${config.scenarioLabel}). Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.title ?? ""}. ${consequence.headline}. ${consequence.passedCount} of ${consequence.totalCount} golden cases passing.`;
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
  buildEffectiveCandidatePrompt,
};
