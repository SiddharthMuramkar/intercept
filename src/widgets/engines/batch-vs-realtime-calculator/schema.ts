/**
 * batch-vs-realtime-calculator — declarative engine config, settings & state (ADR-0001).
 *
 * Strictly scoped to CCAR-F v1.2 Task 4.5 architectural trade-offs:
 * async SLA headroom vs 24-hour max batch window, blocking vs non-blocking lanes,
 * multi-turn tool-calling restrictions, custom_id correlation for unordered .jsonl outputs,
 * selective failed-item retry, pre-batch sync sample refinement, and oversized chunking.
 *
 * ZERO §17 token-pricing or cache-TTL math.
 */

import { z } from "zod";

export const API_LANES = ["sync", "batch"] as const;
export type ApiLane = (typeof API_LANES)[number];

export const CORRELATION_MODES = ["array_index_order", "custom_id"] as const;
export type CorrelationMode = (typeof CORRELATION_MODES)[number];

export const RETRY_POLICIES = ["resubmit_entire_batch", "selective_failed_custom_ids"] as const;
export type RetryPolicy = (typeof RETRY_POLICIES)[number];

export const CADENCE_OPTIONS = [4, 8, 12, 24, 36, 48] as const;
export type CadenceHours = (typeof CADENCE_OPTIONS)[number];

export const MAX_BATCH_WINDOW_HOURS = 24 as const;

export const BatchSettingsSchema = z
  .object({
    preMergeLane: z.enum(API_LANES),
    multiTurnLane: z.enum(API_LANES),
    overnightLane: z.enum(API_LANES),
    cadenceHours: z
      .number()
      .int()
      .refine((v): v is CadenceHours => (CADENCE_OPTIONS as readonly number[]).includes(v), {
        message: `cadenceHours must be one of ${CADENCE_OPTIONS.join(", ")}`,
      }),
    correlationMode: z.enum(CORRELATION_MODES),
    retryPolicy: z.enum(RETRY_POLICIES),
    preBatchSyncSample: z.boolean(),
    chunkOversizedDocs: z.boolean(),
  })
  .strict();
export type BatchSettings = z.infer<typeof BatchSettingsSchema>;
export type BatchSettingField = keyof BatchSettings;

export const BatchPresetSchema = BatchSettingsSchema.extend({
  stepIndex: z.number().int().min(0),
}).strict();

export const BatchNodeSchema = z
  .object({ id: z.string().min(1), label: z.string().min(1) })
  .strict();

export const BatchFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const BatchStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(5),
  })
  .strict();

export const BatchVsRealtimeConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    slaWindowHours: z.number().int().min(24).max(96),
    retryBufferHours: z.number().int().min(0).max(24),
    nodes: z.array(BatchNodeSchema).min(2),
    files: z.array(BatchFileSchema).min(1),
    steps: z.array(BatchStepSchema).min(2),
    presets: z.record(z.string().min(1), BatchPresetSchema),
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
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type BatchVsRealtimeConfig = z.infer<typeof BatchVsRealtimeConfigSchema>;

export interface BatchFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface BatchRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface BatchVsRealtimeState {
  readonly stepIndex: number;
  readonly settings: BatchSettings;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: BatchFocusTarget | null;
  readonly recentActions: readonly BatchRecordedAction[];
}

export type BatchVsRealtimeAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | {
      readonly type: "setSetting";
      readonly field: BatchSettingField;
      readonly value: BatchSettings[BatchSettingField];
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

export type BatchConsequenceStatus =
  | "healthy"
  | "blocking_sla_violation"
  | "multi_turn_unsupported"
  | "order_corruption"
  | "sla_cadence_miss"
  | "full_batch_waste"
  | "unvalidated_prompt_risk"
  | "oversized_retry_loop"
  | "sync_for_async_waste";

export interface BatchConsequence {
  readonly status: BatchConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly worstCaseHours: number;
  readonly slaHeadroomHours: number;
  readonly costClassLabel: string;
  readonly healthy: boolean;
}
