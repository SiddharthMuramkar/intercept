/**
 * orchestration-graph-lab — standalone client-safe Zod schemas & types (ADR-0001).
 *
 * Models Coordinator -> Subagent fan-out, isolated subagent context, Task/Agent
 * spawning, decomposition strategies, and --resume / fork_session DAGs (Tasks 1.2, 1.3, 1.6, 1.7).
 * Zero `@/curriculum/schema` imports so client bundles stay isolated from key schemas.
 */

import { z } from "zod";

export const ORCHESTRATION_SCENARIO_MODES = [
  "coordinator-fanout",
  "subagent-spawning",
  "decomposition-patterns",
  "session-dag",
] as const;
export type OrchestrationScenarioMode = (typeof ORCHESTRATION_SCENARIO_MODES)[number];

export const FANOUT_MODES = [
  "parallel_single_turn",
  "sequential_turns",
  "fixed_full_pipeline",
] as const;
export const CONTEXT_HANDOFF_MODES = ["explicit_structured", "assume_inherited"] as const;
export const DECOMPOSITION_STRATEGIES = [
  "adaptive_or_chained",
  "monolithic_single_pass",
  "parallel_tightly_coupled",
] as const;
export const BREADTH_PARTITIONING_MODES = ["non_overlapping", "narrow_overlapping"] as const;
export const SESSION_STRATEGIES = [
  "named_resume",
  "fork_session",
  "fresh_structured_summary",
  "blind_resume_stale",
] as const;
export const FILESYSTEM_NOTES = ["none", "explicit_diff_hint", "assumed_reverted_by_fork"] as const;

export const OrchestrationSettingsSchema = z
  .object({
    fanoutMode: z.enum(FANOUT_MODES),
    contextHandoff: z.enum(CONTEXT_HANDOFF_MODES),
    coordinatorIncludesTask: z.boolean(),
    decompositionStrategy: z.enum(DECOMPOSITION_STRATEGIES),
    breadthPartitioning: z.enum(BREADTH_PARTITIONING_MODES),
    sessionStrategy: z.enum(SESSION_STRATEGIES),
    filesystemNote: z.enum(FILESYSTEM_NOTES),
  })
  .strict();

export type OrchestrationSettings = z.infer<typeof OrchestrationSettingsSchema>;
export type OrchestrationSettingField = keyof OrchestrationSettings;
export const ORCHESTRATION_SETTING_FIELDS = Object.keys(
  OrchestrationSettingsSchema.shape,
) as OrchestrationSettingField[];

export const OrchestrationPresetSchema = OrchestrationSettingsSchema.partial()
  .extend({
    stepIndex: z.number().int().min(0),
  })
  .strict();

export const OrchestrationNodeRoleSchema = z.enum([
  "coordinator",
  "subagent",
  "synthesizer",
  "pipeline_stage",
  "session",
  "filesystem",
]);
export type OrchestrationNodeRole = z.infer<typeof OrchestrationNodeRoleSchema>;

export const OrchestrationNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    role: OrchestrationNodeRoleSchema,
    summary: z.string().min(1),
    contextScope: z.string().min(1),
    tools: z.array(z.string().min(1)).default([]),
    isIsolated: z.boolean().optional(),
  })
  .strict();
export type OrchestrationNode = z.infer<typeof OrchestrationNodeSchema>;

export const OrchestrationEdgeKindSchema = z.enum([
  "task_spawn",
  "explicit_handoff",
  "chain",
  "session_fork",
  "session_resume",
  "disk_warning",
]);

export const OrchestrationEdgeSchema = z
  .object({
    id: z.string().min(1),
    source: z.string().min(1),
    target: z.string().min(1),
    label: z.string().min(1),
    kind: OrchestrationEdgeKindSchema.optional(),
  })
  .strict();
export type OrchestrationEdge = z.infer<typeof OrchestrationEdgeSchema>;

export const OrchestrationFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();
export type OrchestrationFile = z.infer<typeof OrchestrationFileSchema>;

export const OrchestrationStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(3),
    activeEdgeIds: z.array(z.string().min(1)).default([]),
  })
  .strict();
export type OrchestrationStep = z.infer<typeof OrchestrationStepSchema>;

export const OrchestrationGraphLabConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioMode: z.enum(ORCHESTRATION_SCENARIO_MODES),
    scenarioLabel: z.string().min(1),
    rankdir: z.enum(["TB", "LR"]).default("TB"),
    initialStepIndex: z.number().int().min(0),
    activeSettingFields: z.array(z.enum(ORCHESTRATION_SETTING_FIELDS)).min(1),
    activeInvariantFields: z.array(z.enum(ORCHESTRATION_SETTING_FIELDS)).min(1),
    nodes: z.array(OrchestrationNodeSchema).min(2),
    edges: z.array(OrchestrationEdgeSchema),
    files: z.array(OrchestrationFileSchema).min(1),
    steps: z.array(OrchestrationStepSchema).min(2),
    defaultSettings: OrchestrationSettingsSchema,
    presets: z.record(z.string().min(1), OrchestrationPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    const edgeIds = new Set<string>();
    config.edges.forEach((edge, i) => {
      if (edgeIds.has(edge.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", i, "id"],
          message: `duplicate edge id "${edge.id}"`,
        });
      }
      edgeIds.add(edge.id);
      if (!nodeIds.has(edge.source)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", i, "source"],
          message: `edge source "${edge.source}" does not exist`,
        });
      }
      if (!nodeIds.has(edge.target)) {
        ctx.addIssue({
          code: "custom",
          path: ["edges", i, "target"],
          message: `edge target "${edge.target}" does not exist`,
        });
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
          message: `steps[${i}] references unknown node "${step.nodeId}"`,
        });
      }
      for (const edgeId of step.activeEdgeIds) {
        if (!edgeIds.has(edgeId)) {
          ctx.addIssue({
            code: "custom",
            path: ["steps", i, "activeEdgeIds"],
            message: `steps[${i}] references unknown edge "${edgeId}"`,
          });
        }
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

export type OrchestrationGraphLabConfig = z.infer<typeof OrchestrationGraphLabConfigSchema>;

// ---------------------------------------------------------------------------
// State, actions & consequence readout
// ---------------------------------------------------------------------------

export interface OrchestrationFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface OrchestrationRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface OrchestrationGraphState {
  readonly stepIndex: number;
  readonly settings: OrchestrationSettings;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: OrchestrationFocusTarget | null;
  readonly recentActions: readonly OrchestrationRecordedAction[];
}

export type OrchestrationGraphAction = (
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
      readonly field: OrchestrationSettingField;
      readonly value: OrchestrationSettings[OrchestrationSettingField];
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

export type OrchestrationConsequenceStatus =
  | "running"
  | "healthy"
  | "missing_spawn_tool"
  | "context_loss"
  | "serialized_latency"
  | "narrow_coverage"
  | "attention_dilution"
  | "stale_context"
  | "disk_mismatch";

export interface OrchestrationConsequence {
  readonly status: OrchestrationConsequenceStatus;
  readonly headline: string;
  readonly detail: string;
  readonly rounds: number;
  readonly isolatedSubagents: number;
  readonly healthy: boolean;
}
