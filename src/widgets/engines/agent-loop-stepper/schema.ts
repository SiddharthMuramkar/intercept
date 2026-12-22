/**
 * agent-loop-stepper — declarative engine config, settings and state shapes (ADR-0001).
 *
 * Framework-free and isomorphic: shared by the pure engine, the client view and the
 * `curriculum:verify` dry-run. Everything here is JSON-serializable.
 */

import { z } from "zod";

export const TRACE_IDS = ["parallel_tools", "max_tokens", "pause_turn"] as const;
export type TraceId = (typeof TRACE_IDS)[number];

export const TRACE_LABELS: Readonly<Record<TraceId, string>> = {
  parallel_tools: "Parallel tool_use",
  max_tokens: "max_tokens cut-off",
  pause_turn: "pause_turn resume",
};

export const TERMINATION_MODES = ["stop_reason", "text_presence"] as const;
export const TOOL_RESULT_BUNDLING_MODES = [
  "single_user_turn_first",
  "split_with_prefix_text",
] as const;
export const PAUSE_TURN_HANDLING_MODES = ["resume_unchanged", "treat_as_end_turn"] as const;

export const LoopSettingsSchema = z
  .object({
    terminationMode: z.enum(TERMINATION_MODES),
    toolResultBundling: z.enum(TOOL_RESULT_BUNDLING_MODES),
    guardMaxTokensToolUse: z.boolean(),
    pauseTurnHandling: z.enum(PAUSE_TURN_HANDLING_MODES),
  })
  .strict();
export type LoopSettings = z.infer<typeof LoopSettingsSchema>;
export type LoopSettingField = keyof LoopSettings;
export const LOOP_SETTING_FIELDS = Object.keys(LoopSettingsSchema.shape) as LoopSettingField[];

export const LoopPresetSchema = LoopSettingsSchema.extend({
  stepIndex: z.number().int().min(0),
  pauseTurnHandling: z.enum(PAUSE_TURN_HANDLING_MODES).default("resume_unchanged"),
}).strict();

export const LoopStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    stopReason: z.string().min(1).nullable(),
    summary: z.string().min(3),
  })
  .strict();
export type LoopStep = z.infer<typeof LoopStepSchema>;

export const LoopFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const LoopNodeSchema = z
  .object({ id: z.string().min(1), label: z.string().min(1) })
  .strict();

export const AgentLoopStepperConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    initialStepIndex: z.number().int().min(0),
    maxSafetyIterations: z.number().int().min(1),
    nodes: z.array(LoopNodeSchema).min(2),
    files: z.array(LoopFileSchema).min(1),
    steps: z.array(LoopStepSchema).min(2),
    alternateTraces: z
      .object({
        max_tokens: z.array(LoopStepSchema).min(2),
        pause_turn: z.array(LoopStepSchema).min(2),
      })
      .strict(),
    presets: z.record(z.string().min(1), LoopPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    const traces: [string, readonly LoopStep[]][] = [
      ["steps", config.steps],
      ["alternateTraces.max_tokens", config.alternateTraces.max_tokens],
      ["alternateTraces.pause_turn", config.alternateTraces.pause_turn],
    ];
    for (const [name, steps] of traces) {
      if (steps.length !== config.steps.length) {
        ctx.addIssue({
          code: "custom",
          path: [name],
          message: `${name} must have ${config.steps.length} steps like the main trace (got ${steps.length})`,
        });
      }
      steps.forEach((step, i) => {
        if (step.stepIndex !== i) {
          ctx.addIssue({
            code: "custom",
            path: [name, i, "stepIndex"],
            message: `${name}[${i}].stepIndex must equal ${i}`,
          });
        }
        if (!nodeIds.has(step.nodeId)) {
          ctx.addIssue({
            code: "custom",
            path: [name, i, "nodeId"],
            message: `${name}[${i}] references unknown node "${step.nodeId}"`,
          });
        }
      });
    }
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

export type AgentLoopStepperConfig = z.infer<typeof AgentLoopStepperConfigSchema>;

// ---------------------------------------------------------------------------
// State, actions and consequence readout
// ---------------------------------------------------------------------------

export interface LoopFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface LoopRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface AgentLoopState {
  readonly trace: TraceId;
  readonly stepIndex: number;
  readonly settings: LoopSettings;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: LoopFocusTarget | null;
  readonly recentActions: readonly LoopRecordedAction[];
}

export type AgentLoopAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setTrace"; readonly trace: TraceId }
  | {
      readonly type: "setSetting";
      readonly field: LoopSettingField;
      readonly value: LoopSettings[LoopSettingField];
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

export type ConsequenceStatus =
  "running" | "completed" | "premature_exit" | "api_error" | "executed_truncated_tool";

export interface LoopConsequence {
  readonly status: ConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly toolsRequested: number;
  readonly toolsExecuted: number;
  readonly healthy: boolean;
}
