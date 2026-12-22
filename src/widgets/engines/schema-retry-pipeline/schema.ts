/**
 * schema-retry-pipeline — declarative engine config, settings and state shapes (ADR-0001).
 *
 * Covers CCAR-F Tasks 4.3 (tool_use + JSON Schema, syntax vs semantic, nullable fields,
 * extensible ambiguity enums) and 4.4 (retry-with-error-feedback, retry limits on absent data,
 * calculated_total vs stated_total reconciliation, detected_pattern dismissal analytics).
 */

import { z } from "zod";

export const TOOL_CHOICE_MODES = ["auto", "any", "forced_tool"] as const;
export type ToolChoiceMode = (typeof TOOL_CHOICE_MODES)[number];

export const SchemaPipelineSettingsSchema = z
  .object({
    toolChoiceMode: z.enum(TOOL_CHOICE_MODES),
    nullableOptionalFields: z.boolean(),
    extensibleAmbiguityEnum: z.boolean(),
    semanticCrossCheck: z.boolean(),
    retryWithErrorFeedback: z.boolean(),
    skipAbsentDataRetry: z.boolean(),
    trackDetectedPattern: z.boolean(),
    maxRetries: z.number().int().min(0).max(3),
  })
  .strict();
export type SchemaPipelineSettings = z.infer<typeof SchemaPipelineSettingsSchema>;
export type SchemaPipelineSettingField = keyof SchemaPipelineSettings;

export const SchemaPresetSchema = SchemaPipelineSettingsSchema.extend({
  stepIndex: z.number().int().min(0),
  docId: z.string().min(1),
}).strict();

export const SchemaDocumentSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(2),
    excerpt: z.string().min(5),
    absentFields: z.array(z.string().min(1)),
    hasMathMismatch: z.boolean(),
    hasAmbiguousCategory: z.boolean(),
  })
  .strict();
export type SchemaDocument = z.infer<typeof SchemaDocumentSchema>;

export const SchemaNodeSchema = z
  .object({ id: z.string().min(1), label: z.string().min(1) })
  .strict();

export const SchemaFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const SchemaStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(5),
  })
  .strict();

export const SchemaRetryPipelineConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    initialDocId: z.string().min(1),
    nodes: z.array(SchemaNodeSchema).min(2),
    files: z.array(SchemaFileSchema).min(1),
    steps: z.array(SchemaStepSchema).min(2),
    documents: z.array(SchemaDocumentSchema).min(1),
    presets: z.record(z.string().min(1), SchemaPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    const docIds = new Set(config.documents.map((d) => d.id));
    if (!docIds.has(config.initialDocId)) {
      ctx.addIssue({ code: "custom", path: ["initialDocId"], message: "unknown initialDocId" });
    }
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
      if (!docIds.has(preset.docId)) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", id, "docId"],
          message: `unknown preset docId "${preset.docId}"`,
        });
      }
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type SchemaRetryPipelineConfig = z.infer<typeof SchemaRetryPipelineConfigSchema>;

export interface SchemaFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface SchemaRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface SchemaRetryPipelineState {
  readonly stepIndex: number;
  readonly docId: string;
  readonly settings: SchemaPipelineSettings;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: SchemaFocusTarget | null;
  readonly recentActions: readonly SchemaRecordedAction[];
}

export type SchemaRetryPipelineAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setDoc"; readonly docId: string }
  | {
      readonly type: "setSetting";
      readonly field: SchemaPipelineSettingField;
      readonly value: SchemaPipelineSettings[SchemaPipelineSettingField];
    }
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

export type SchemaConsequenceStatus =
  | "healthy"
  | "conflict_flagged"
  | "syntax_error"
  | "fabricated_field"
  | "enum_forced_guess"
  | "semantic_mismatch_missed"
  | "hallucination_retry_loop"
  | "blind_retry";

export interface SchemaConsequence {
  readonly status: SchemaConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly syntaxValid: boolean;
  readonly semanticValid: boolean;
  readonly retriesExecuted: number;
  readonly healthy: boolean;
  readonly outputPreview: string;
}
