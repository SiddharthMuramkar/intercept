/**
 * ci-pipeline-simulator — standalone client-safe Zod schemas & types (ADR-0001).
 *
 * Models headless Claude Code CI/CD runs (`-p`, `--bare`, `--max-turns`,
 * `--max-budget-usd`, `--system-prompt`, `--append-system-prompt`,
 * `--json-schema`, `REVIEW.md`, `dontAsk`, `is_error`, and independent review
 * deduplication) for Task 3.6. Standalone local schemas keep client bundles isolated.
 */

import { z } from "zod";

export const CI_OUTPUT_FORMATS = ["text", "json", "stream-json"] as const;
export const CI_PERMISSION_MODES = [
  "dontAsk",
  "default",
  "acceptEdits",
  "auto",
  "plan",
  "bypassPermissions",
] as const;
export const SYSTEM_PROMPT_FLAGS = ["none", "append", "replace"] as const;
export const CI_STAGE_KINDS = [
  "trigger",
  "cli",
  "prompt",
  "guardrails",
  "output",
  "dedup",
] as const;

export const CiSettingsSchema = z
  .object({
    printMode: z.boolean(),
    bareMode: z.boolean(),
    outputFormat: z.enum(CI_OUTPUT_FORMATS),
    jsonSchemaEnabled: z.boolean(),
    checksIsError: z.boolean(),
    permissionMode: z.enum(CI_PERMISSION_MODES),
    allowedToolsConfigured: z.boolean(),
    maxTurns: z.number().int().min(0).max(200),
    maxBudgetUsd: z.number().min(0).max(500),
    systemPromptFlag: z.enum(SYSTEM_PROMPT_FLAGS),
    reviewMdEnabled: z.boolean(),
    independentSession: z.boolean(),
    dedupPriorFindings: z.boolean(),
    githubTokenOverride: z.boolean(),
  })
  .strict();

export type CiSettings = z.infer<typeof CiSettingsSchema>;
export type CiSettingField = keyof CiSettings;
export const CI_SETTING_FIELDS = Object.keys(CiSettingsSchema.shape) as CiSettingField[];

export const CiPresetSchema = CiSettingsSchema.partial()
  .extend({
    stepIndex: z.number().int().min(0),
  })
  .strict();

export const CiRuntimeNoteSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(3),
    examTruth: z.string().min(5),
    runtimeBehavior: z.string().min(5),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sourceUrl: z.string().url(),
    scope: z.literal("runtime-note"),
  })
  .strict();

export const CiNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    stage: z.enum(CI_STAGE_KINDS),
    summary: z.string().min(1),
  })
  .strict();
export type CiNode = z.infer<typeof CiNodeSchema>;

export const CiCodeFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const CiStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(3),
  })
  .strict();
export type CiStep = z.infer<typeof CiStepSchema>;

export const CiPipelineSimulatorConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    requiresSettingsHooks: z.boolean(),
    preserveDefaultSystemPrompt: z.boolean(),
    nodes: z.array(CiNodeSchema).min(2),
    files: z.array(CiCodeFileSchema).min(1),
    steps: z.array(CiStepSchema).min(2),
    runtimeNotes: z.array(CiRuntimeNoteSchema),
    defaultSettings: CiSettingsSchema,
    presets: z.record(z.string().min(1), CiPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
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
          message: `steps[${i}] references unknown node "${step.nodeId}"`,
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
          message: `preset "${id}" stepIndex out of range`,
        });
      }
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type CiPipelineSimulatorConfig = z.infer<typeof CiPipelineSimulatorConfigSchema>;

// ---------------------------------------------------------------------------
// State, actions & consequence readout
// ---------------------------------------------------------------------------

export interface CiFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface CiRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface CiPipelineSimulatorState {
  readonly stepIndex: number;
  readonly settings: CiSettings;
  readonly activeTab: "cli" | "github-action";
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: CiFocusTarget | null;
  readonly recentActions: readonly CiRecordedAction[];
}

export type CiPipelineSimulatorAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setTab"; readonly tab: "cli" | "github-action" }
  | {
      readonly type: "setSetting";
      readonly field: CiSettingField;
      readonly value: CiSettings[CiSettingField];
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

export type CiConsequenceStatus =
  | "healthy"
  | "ci_hang_interactive"
  | "bare_hooks_conflict"
  | "bypass_permissions_unsafe"
  | "unbounded_turns"
  | "unbounded_budget"
  | "system_prompt_dropped_defaults"
  | "missing_review_md"
  | "missing_json_schema"
  | "missing_is_error_check"
  | "biased_self_review"
  | "duplicate_findings_risk"
  | "github_token_ci_block";

export interface CiConsequence {
  readonly status: CiConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly healthy: boolean;
}
