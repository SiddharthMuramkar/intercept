/**
 * prompt-output-comparator — declarative engine config, state and actions (ADR-0001).
 *
 * Reusable across CCAR-F Tasks 4.1 (explicit report/skip criteria), 4.2 (few-shot prompting),
 * and 4.6 (multi-instance / multi-pass review). Framework-free and JSON-serializable.
 */

import { z } from "zod";

export const DIFF_STYLES = ["split", "unified"] as const;
export type DiffStyle = (typeof DIFF_STYLES)[number];

export const EVAL_CATEGORIES = [
  "true_positive",
  "edge_case",
  "noisy_fp",
  "format_variation",
  "cross_file",
] as const;
export type EvalCategory = (typeof EVAL_CATEGORIES)[number];

export const BASELINE_VERDICTS = [
  "pass",
  "fail",
  "false_positive",
  "format_drift",
  "missed_bug",
] as const;
export type BaselineVerdict = (typeof BASELINE_VERDICTS)[number];

export const ComparatorToggleDefSchema = z
  .object({
    field: z.string().min(1),
    label: z.string().min(2),
    description: z.string().min(5),
    healthy: z.boolean(),
    targetNodeId: z.string().min(1),
    invariantCode: z.string().min(1),
    invariantMessage: z.string().min(5).max(160),
    promptSnippetAdded: z.string().min(1).optional(),
  })
  .strict();
export type ComparatorToggleDef = z.infer<typeof ComparatorToggleDefSchema>;

export const ComparatorEvalCaseSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(2),
    category: z.enum(EVAL_CATEGORIES),
    inputSummary: z.string().min(5),
    baselineVerdict: z.enum(BASELINE_VERDICTS),
    baselineNote: z.string().min(5),
    fixedNote: z.string().min(5),
    requiredFields: z.array(z.string().min(1)).min(1),
  })
  .strict();
export type ComparatorEvalCase = z.infer<typeof ComparatorEvalCaseSchema>;

export const ComparatorNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    role: z.string().min(1),
  })
  .strict();

export const ComparatorFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const ComparatorStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(5),
    focusCaseId: z.string().min(1).optional(),
  })
  .strict();

export const ComparatorPresetSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    diffStyle: z.enum(DIFF_STYLES).default("split"),
    toggles: z.record(z.string().min(1), z.boolean()),
  })
  .strict();

export const PromptOutputComparatorConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    baselineLabel: z.string().min(1),
    candidateLabel: z.string().min(1),
    baselinePrompt: z.string().min(1),
    candidatePrompt: z.string().min(1),
    toggles: z.array(ComparatorToggleDefSchema).min(1).max(6),
    evalCases: z.array(ComparatorEvalCaseSchema).min(2).max(8),
    nodes: z.array(ComparatorNodeSchema).min(2),
    files: z.array(ComparatorFileSchema).min(1),
    steps: z.array(ComparatorStepSchema).min(2),
    presets: z.record(z.string().min(1), ComparatorPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    const toggleFields = new Set(config.toggles.map((t) => t.field));
    if (toggleFields.size !== config.toggles.length) {
      ctx.addIssue({ code: "custom", path: ["toggles"], message: "toggle fields must be unique" });
    }
    config.toggles.forEach((toggle, i) => {
      if (!nodeIds.has(toggle.targetNodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["toggles", i, "targetNodeId"],
          message: `unknown targetNodeId "${toggle.targetNodeId}"`,
        });
      }
    });
    const caseIds = new Set(config.evalCases.map((c) => c.id));
    config.evalCases.forEach((evalCase, i) => {
      for (const req of evalCase.requiredFields) {
        if (!toggleFields.has(req)) {
          ctx.addIssue({
            code: "custom",
            path: ["evalCases", i, "requiredFields"],
            message: `unknown toggle field "${req}"`,
          });
        }
      }
    });
    config.steps.forEach((step, i) => {
      if (step.stepIndex !== i) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", i, "stepIndex"],
          message: `steps[${i}].stepIndex must equal ${i}`,
        });
      }
      if (!nodeIds.has(step.nodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", i, "nodeId"],
          message: `unknown nodeId "${step.nodeId}"`,
        });
      }
      if (step.focusCaseId && !caseIds.has(step.focusCaseId)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", i, "focusCaseId"],
          message: `unknown focusCaseId "${step.focusCaseId}"`,
        });
      }
    });
    for (const required of ["reset", "broken", "reference_fix"]) {
      if (!config.presets[required]) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", required],
          message: `missing mandatory preset "${required}"`,
        });
      }
    }
    for (const [id, preset] of Object.entries(config.presets)) {
      if (preset.stepIndex >= config.steps.length) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", id, "stepIndex"],
          message: "preset stepIndex out of range",
        });
      }
      for (const field of toggleFields) {
        if (!(field in preset.toggles)) {
          ctx.addIssue({
            code: "custom",
            path: ["presets", id, "toggles", field],
            message: `preset "${id}" missing toggle "${field}"`,
          });
        }
      }
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type PromptOutputComparatorConfig = z.infer<typeof PromptOutputComparatorConfigSchema>;

// ---------------------------------------------------------------------------
// Runtime state, actions & consequence readout
// ---------------------------------------------------------------------------

export interface ComparatorFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface ComparatorRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface PromptOutputComparatorState {
  readonly stepIndex: number;
  readonly toggles: Readonly<Record<string, boolean>>;
  readonly diffStyle: DiffStyle;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: ComparatorFocusTarget | null;
  readonly recentActions: readonly ComparatorRecordedAction[];
}

export type PromptOutputComparatorAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setToggle"; readonly field: string; readonly value: boolean }
  | { readonly type: "setDiffStyle"; readonly diffStyle: DiffStyle }
  | { readonly type: "highlight"; readonly nodeId: string }
  | {
      readonly type: "focusLines";
      readonly fileId: string;
      readonly startLine: number;
      readonly endLine: number;
    }
  | { readonly type: "clearFocus" }
  | { readonly type: "setSimplerView"; readonly active: boolean }
) & { readonly atMs?: number };

export interface CaseEvaluation {
  readonly id: string;
  readonly label: string;
  readonly category: EvalCategory;
  readonly passed: boolean;
  readonly outcome: "pass" | "false_positive" | "format_drift" | "missed_bug" | "fail";
  readonly note: string;
}

export type ComparatorStatus =
  "healthy" | "noisy_false_positives" | "format_drift" | "missed_defects";

export interface ComparatorConsequence {
  readonly status: ComparatorStatus;
  readonly headline: string;
  readonly detail: string;
  readonly passedCount: number;
  readonly totalCount: number;
  readonly falsePositiveCount: number;
  readonly healthy: boolean;
  readonly cases: readonly CaseEvaluation[];
}
