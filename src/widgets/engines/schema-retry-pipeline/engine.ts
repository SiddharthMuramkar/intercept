/**
 * schema-retry-pipeline — pure deterministic Widget engine (ADR-0001).
 *
 * Models CCAR-F Tasks 4.3 & 4.4 extraction pipelines: tool_use schema enforcement,
 * syntax vs semantic validation, nullable anti-fabrication, extensible ambiguity enums,
 * retry-with-error-feedback limits, and detected_pattern tracking.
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
  type SchemaConsequence,
  type SchemaDocument,
  type SchemaPipelineSettingField,
  type SchemaPipelineSettings,
  SchemaPipelineSettingsSchema,
  type SchemaRecordedAction,
  type SchemaRetryPipelineAction,
  type SchemaRetryPipelineConfig,
  SchemaRetryPipelineConfigSchema,
  type SchemaRetryPipelineState,
} from "./schema";

const RESET_PRESET_ID = "reset";
const MAX_RECENT_ACTIONS = 5;

function clampStep(index: number, config: SchemaRetryPipelineConfig): number {
  return Math.max(0, Math.min(config.steps.length - 1, index));
}

function settingsFromPreset(
  config: SchemaRetryPipelineConfig,
  presetId: string,
): SchemaPipelineSettings {
  const preset = config.presets[presetId] ?? config.presets[RESET_PRESET_ID];
  if (!preset) {
    throw new Error(`schema-retry-pipeline: preset "${presetId}" missing`);
  }
  return {
    toolChoiceMode: preset.toolChoiceMode,
    nullableOptionalFields: preset.nullableOptionalFields,
    extensibleAmbiguityEnum: preset.extensibleAmbiguityEnum,
    semanticCrossCheck: preset.semanticCrossCheck,
    retryWithErrorFeedback: preset.retryWithErrorFeedback,
    skipAbsentDataRetry: preset.skipAbsentDataRetry,
    trackDetectedPattern: preset.trackDetectedPattern,
    maxRetries: preset.maxRetries,
  };
}

function recordAction(
  prev: readonly SchemaRecordedAction[],
  type: string,
  target: string | undefined,
  atMs: number | undefined,
): readonly SchemaRecordedAction[] {
  const entry: SchemaRecordedAction = {
    type,
    ...(target ? { target: target.slice(0, 48) } : {}),
    atMs: Math.max(0, Math.round(atMs ?? 0)),
  };
  return [...prev, entry].slice(-MAX_RECENT_ACTIONS);
}

function makeInitialState(
  config: SchemaRetryPipelineConfig,
  presetId = RESET_PRESET_ID,
): SchemaRetryPipelineState {
  const resolvedId = presetId in config.presets ? presetId : RESET_PRESET_ID;
  const preset = config.presets[resolvedId];
  return {
    stepIndex: preset ? preset.stepIndex : config.initialStepIndex,
    docId: preset ? preset.docId : config.initialDocId,
    settings: settingsFromPreset(config, resolvedId),
    activePreset: preset ? resolvedId : null,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function getActiveDoc(
  state: SchemaRetryPipelineState,
  config: SchemaRetryPipelineConfig,
): SchemaDocument {
  return (
    config.documents.find((d) => d.id === state.docId) ?? (config.documents[0] as SchemaDocument)
  );
}

function buildOutputPreview(doc: SchemaDocument, settings: SchemaPipelineSettings): string {
  const poValue =
    doc.absentFields.length > 0
      ? settings.nullableOptionalFields
        ? settings.skipAbsentDataRetry
          ? "null"
          : '"PO-99412 (hallucinated on retry)"'
        : '"PO-00000 (fabricated)"'
      : '"PO-8812"';
  const category = doc.hasAmbiguousCategory
    ? settings.extensibleAmbiguityEnum
      ? '"other", "category_detail": "temporary cold-chain surcharge"'
      : '"freight" (forced inaccurate enum)'
    : '"freight"';
  const totals = doc.hasMathMismatch
    ? settings.semanticCrossCheck
      ? '"stated_total": 450, "calculated_total": 420, "conflict_detected": true'
      : '"total": 450'
    : '"stated_total": 420, "calculated_total": 420, "conflict_detected": false';
  const patternLine = settings.trackDetectedPattern
    ? ',\n  "detected_pattern": "invoice_reconciliation"'
    : "";
  if (settings.toolChoiceMode === "auto") {
    return "Here is the extracted info as text:\nVendor looks like Metro Rail, total maybe $450...";
  }
  return `{\n  "po_number": ${poValue},\n  "category": ${category},\n  ${totals}${patternLine}\n}`;
}

function describeConsequence(
  state: SchemaRetryPipelineState,
  config: SchemaRetryPipelineConfig,
): SchemaConsequence {
  const doc = getActiveDoc(state, config);
  const s = state.settings;
  const outputPreview = buildOutputPreview(doc, s);

  if (s.toolChoiceMode === "auto") {
    return {
      status: "syntax_error",
      headline: "Unstructured prose returned — JSON parse failed",
      detail:
        "Without forced tool_use (tool_choice: 'any' or named tool in CCAR-F v1.2) or native JSON Schema, the model can respond with free-form prose instead of guaranteed schema-valid JSON.",
      syntaxValid: false,
      semanticValid: false,
      retriesExecuted: 0,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.absentFields.length > 0 && !s.nullableOptionalFields) {
    return {
      status: "fabricated_field",
      headline: `Non-null required constraint forced fabrication of "${doc.absentFields[0]}"`,
      detail:
        "JSON Schema forced a string value even though the source document omits it. Mark potentially absent fields nullable/optional to eliminate fabrication.",
      syntaxValid: true,
      semanticValid: false,
      retriesExecuted: 0,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.hasAmbiguousCategory && !s.extensibleAmbiguityEnum) {
    return {
      status: "enum_forced_guess",
      headline: "Closed enum forced an inaccurate category classification",
      detail:
        "Add 'unclear' or 'other' paired with a detail string so novel values are captured cleanly instead of jammed into the wrong category.",
      syntaxValid: true,
      semanticValid: false,
      retriesExecuted: 0,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.hasMathMismatch && !s.semanticCrossCheck) {
    return {
      status: "semantic_mismatch_missed",
      headline: "Valid JSON syntax, silent semantic math error ($420 ≠ $450)",
      detail:
        "tool_use + JSON Schema guarantees syntax only. Extract calculated_total alongside stated_total plus conflict_detected so downstream validation catches arithmetic mismatches.",
      syntaxValid: true,
      semanticValid: false,
      retriesExecuted: 0,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.absentFields.length > 0 && s.maxRetries > 0 && !s.skipAbsentDataRetry) {
    return {
      status: "hallucination_retry_loop",
      headline: `Retried genuinely absent "${doc.absentFields[0]}" ${s.maxRetries}× — hallucination risk`,
      detail:
        "Retries fix format, structural, and calculation errors — never missing source data. Stop immediately and return null when information is absent.",
      syntaxValid: true,
      semanticValid: false,
      retriesExecuted: s.maxRetries,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.hasMathMismatch && s.maxRetries > 0 && !s.retryWithErrorFeedback) {
    return {
      status: "blind_retry",
      headline: "Retried without original source, failed JSON, or validation errors",
      detail:
        "A blind retry repeats the same error. Include the source document, prior JSON, and exact validation errors in the retry prompt.",
      syntaxValid: true,
      semanticValid: false,
      retriesExecuted: s.maxRetries,
      healthy: false,
      outputPreview,
    };
  }

  if (doc.hasMathMismatch && s.semanticCrossCheck) {
    return {
      status: "conflict_flagged",
      headline: "Semantic conflict caught (calculated $420 vs stated $450)",
      detail:
        "Paired reconciliation fields surfaced conflict_detected: true cleanly for targeted retry or human review.",
      syntaxValid: true,
      semanticValid: true,
      retriesExecuted: s.maxRetries > 0 ? 1 : 0,
      healthy: true,
      outputPreview,
    };
  }

  return {
    status: "healthy",
    headline: "Schema-valid and semantically verified extraction",
    detail:
      "Absent fields return null without futile retries, ambiguous categories map to extensible enums, and reconciliation checks pass.",
    syntaxValid: true,
    semanticValid: true,
    retriesExecuted: 0,
    healthy: true,
    outputPreview,
  };
}

function brokenInvariants(state: SchemaRetryPipelineState, config: SchemaRetryPipelineConfig) {
  const s = state.settings;
  const items: { code: string; targetId?: string; message: string }[] = [];
  const firstNode = config.nodes[1]?.id ?? config.nodes[0]?.id;
  const gateNode = config.nodes[2]?.id ?? firstNode;
  const semanticNode = config.nodes[3]?.id ?? gateNode;
  const retryNode = config.nodes[4]?.id ?? semanticNode;

  if (s.toolChoiceMode === "auto") {
    items.push({
      code: "TOOL_CHOICE_FORCED",
      targetId: firstNode,
      message: "tool_choice is 'auto' — prose bypasses JSON schema",
    });
  }
  if (!s.nullableOptionalFields) {
    items.push({
      code: "NULLABLE_ANTI_FABRICATION",
      targetId: gateNode,
      message: "Absent fields are non-null required (forces fabrication)",
    });
  }
  if (!s.extensibleAmbiguityEnum) {
    items.push({
      code: "EXTENSIBLE_ENUM",
      targetId: gateNode,
      message: "Closed enum lacks 'unclear'/'other' + detail",
    });
  }
  if (!s.semanticCrossCheck) {
    items.push({
      code: "SEMANTIC_RECONCILIATION",
      targetId: semanticNode,
      message: "Missing calculated_total/conflict_detected check",
    });
  }
  if (!s.skipAbsentDataRetry) {
    items.push({
      code: "STOP_RETRY_ABSENT_DATA",
      targetId: retryNode,
      message: "Retries genuinely absent source fields",
    });
  }
  if (!s.retryWithErrorFeedback) {
    items.push({
      code: "ERROR_FEEDBACK_RETRY",
      targetId: retryNode,
      message: "Retry omits failed JSON and validation error text",
    });
  }
  return items;
}

function diffFromReset(state: SchemaRetryPipelineState, config: SchemaRetryPipelineConfig) {
  const base = config.presets[RESET_PRESET_ID];
  if (!base) return [];
  const fields: SchemaPipelineSettingField[] = [
    "toolChoiceMode",
    "nullableOptionalFields",
    "extensibleAmbiguityEnum",
    "semanticCrossCheck",
    "retryWithErrorFeedback",
    "skipAbsentDataRetry",
    "trackDetectedPattern",
    "maxRetries",
  ];
  const diffs: { field: string; from: string; to: string }[] = [];
  for (const field of fields) {
    if (base[field] !== state.settings[field]) {
      diffs.push({ field, from: String(base[field]), to: String(state.settings[field]) });
    }
  }
  if (base.docId !== state.docId) {
    diffs.push({ field: "docId", from: base.docId, to: state.docId });
  }
  return diffs.slice(0, 4);
}

function isValidLineRange(
  config: SchemaRetryPipelineConfig,
  fileId: string,
  startLine: number,
  endLine: number,
): boolean {
  const file = config.files.find((f) => f.fileId === fileId);
  if (!file) return false;
  return startLine >= 1 && endLine >= startLine && endLine <= file.lines.length;
}

export const engine: WidgetEngine<
  SchemaRetryPipelineConfig,
  SchemaRetryPipelineState,
  SchemaRetryPipelineAction
> & {
  describeConsequence: typeof describeConsequence;
} = {
  kind: "schema-retry-pipeline",
  configSchema: SchemaRetryPipelineConfigSchema,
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
      case "setDoc": {
        if (!config.documents.some((d) => d.id === action.docId)) return state;
        return {
          ...state,
          docId: action.docId,
          activePreset: null,
          recentActions: recordAction(state.recentActions, "setDoc", action.docId, action.atMs),
        };
      }
      case "setSetting": {
        const candidate = { ...state.settings, [action.field]: action.value };
        const parsed = SchemaPipelineSettingsSchema.safeParse(candidate);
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
      case "highlight": {
        if (!config.nodes.some((n) => n.id === action.nodeId)) return state;
        return {
          ...state,
          focusTarget: { kind: "node", id: action.nodeId },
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
  ): TutorCommandResult<SchemaRetryPipelineState> {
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
        const candidateSettings: Record<string, unknown> = { ...state.settings };
        let nextDocId = state.docId;
        for (const [key, value] of Object.entries(cmd.patch)) {
          if (key === "docId") {
            if (typeof value !== "string" || !config.documents.some((d) => d.id === value)) {
              return {
                nextState: state,
                label: "Rejected patch",
                applied: false,
                reason: `Unknown docId "${String(value)}"`,
              };
            }
            nextDocId = value;
            continue;
          }
          candidateSettings[key] = value;
        }
        const validated = SchemaPipelineSettingsSchema.safeParse(candidateSettings);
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
            docId: nextDocId,
            settings: validated.data,
            activePreset: null,
            recentActions: recordAction(state.recentActions, "applyConfigPatch", undefined, 0),
          },
          label: "Updated schema pipeline settings",
          applied: true,
        };
      }
    }
  },

  serializeForTutor(
    state: SchemaRetryPipelineState,
    config: SchemaRetryPipelineConfig,
    mode: WidgetMode,
  ): WidgetStateSnapshot {
    const consequence = describeConsequence(state, config);
    const broken = brokenInvariants(state, config).slice(0, 3);
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return {
      widgetId: config.widgetId,
      engineKind: "schema-retry-pipeline",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary:
        `${consequence.status} on ${state.docId}; step ${state.stepIndex + 1}: ${step?.title ?? ""}`.slice(
          0,
          240,
        ),
      metrics: {
        syntaxValid: consequence.syntaxValid,
        semanticValid: consequence.semanticValid,
        retries: consequence.retriesExecuted,
        toolChoice: state.settings.toolChoiceMode,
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

  evaluateGoal(state: SchemaRetryPipelineState, goalSpec: BreakFixGoalSpec): GoalEvaluationResult {
    const diagnostics: string[] = [];
    let passed = 0;
    for (const check of goalSpec.checks) {
      const field = check.field as SchemaPipelineSettingField | undefined;
      if (!field || !(field in state.settings)) {
        diagnostics.push(`${check.code}: unknown check field`);
        continue;
      }
      const actual = state.settings[field];
      if (actual === check.expected) {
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
    const doc = getActiveDoc(state, config);
    return `Schema Retry Pipeline (${config.scenarioLabel}). Document: ${doc.label}. Step ${state.stepIndex + 1} of ${config.steps.length}. ${consequence.headline}. Syntax valid: ${consequence.syntaxValid}. Semantic valid: ${consequence.semanticValid}.`;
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
