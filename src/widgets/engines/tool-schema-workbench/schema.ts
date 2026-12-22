/**
 * tool-schema-workbench — standalone client-safe Zod config, state, and diagnostic schemas.
 *
 * Reusable across CCAR-F Tasks 2.1 (tool descriptions & ACI design) and
 * 2.3 (role-scoped tool distribution & tool_choice / strict / thinking matrix).
 * Keep standalone and client-safe with no curriculum schema imports.
 */

import { z } from "zod";

export const TOOL_WORKBENCH_MODES = ["aci_design", "distribution_tool_choice"] as const;
export type ToolWorkbenchMode = (typeof TOOL_WORKBENCH_MODES)[number];

export const TOOL_CHOICE_TYPES = ["auto", "any", "tool", "none"] as const;
export type ToolChoiceType = (typeof TOOL_CHOICE_TYPES)[number];

export const THINKING_MODES = ["off", "adaptive", "enabled"] as const;
export type ThinkingMode = (typeof THINKING_MODES)[number];

export const CLAUDE_MODEL_IDS = [
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-mythos-5-2",
  "claude-opus-5",
  "claude-haiku-4-5",
  "claude-sonnet-4-5",
] as const;
export type ClaudeModelId = (typeof CLAUDE_MODEL_IDS)[number];

export const WorkbenchRuntimeNoteSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(10),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sourceUrl: z.string().url(),
  })
  .strict();
export type WorkbenchRuntimeNote = z.infer<typeof WorkbenchRuntimeNoteSchema>;

export const ToolDefinitionPropertySchema = z
  .object({
    type: z.string().min(1).optional(),
    description: z.string().optional(),
    enum: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
    pattern: z.string().optional(),
    items: z.record(z.string(), z.unknown()).optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export const ToolDefinitionSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .regex(/^[a-zA-Z0-9_-]{1,64}$/, "Tool name must match ^[a-zA-Z0-9_-]{1,64}$"),
    description: z.string().min(1),
    input_schema: z
      .object({
        type: z.literal("object"),
        properties: z.record(z.string(), ToolDefinitionPropertySchema),
        required: z.array(z.string()).optional(),
        additionalProperties: z.boolean().optional(),
      })
      .passthrough(),
    strict: z.boolean().optional(),
    defer_loading: z.boolean().optional(),
    cache_control: z.record(z.string(), z.unknown()).optional(),
    allowed_callers: z.array(z.string()).optional(),
    input_examples: z.array(z.record(z.string(), z.unknown())).optional(),
  })
  .passthrough();

export const ToolCatalogSchema = z.array(ToolDefinitionSchema).min(1);
export type ParsedToolDefinition = z.infer<typeof ToolDefinitionSchema>;

export const WorkbenchNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    role: z.string().min(1),
  })
  .strict();

export const WorkbenchFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const WorkbenchStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(5),
  })
  .strict();

export const WorkbenchPresetSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    toolsJson: z.string().min(2),
    systemPromptKeywordConflict: z.boolean(),
    modelId: z.enum(CLAUDE_MODEL_IDS),
    thinkingMode: z.enum(THINKING_MODES),
    toolChoiceType: z.enum(TOOL_CHOICE_TYPES),
    forcedToolName: z.string().min(1).optional(),
    disableParallelToolUse: z.boolean(),
    strictToolsRequired: z.boolean(),
  })
  .strict();

export const ToolSchemaWorkbenchConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    mode: z.enum(TOOL_WORKBENCH_MODES),
    initialStepIndex: z.number().int().min(0),
    systemPromptSample: z.string().min(5),
    conflictingSystemPrompt: z.string().min(5),
    cleanSystemPrompt: z.string().min(5),
    modelId: z.enum(CLAUDE_MODEL_IDS),
    thinkingMode: z.enum(THINKING_MODES),
    toolChoiceType: z.enum(TOOL_CHOICE_TYPES),
    forcedToolName: z.string().min(1).optional(),
    disableParallelToolUse: z.boolean(),
    strictToolsRequired: z.boolean(),
    maxAllowedToolsPerAgent: z.number().int().min(1).max(30),
    roleConstraintLabel: z.string().min(2),
    forbiddenRoleTools: z.array(z.string().min(1)),
    toolsJson: z.string().min(2),
    runtimeNotes: z.array(WorkbenchRuntimeNoteSchema).default([]),
    nodes: z.array(WorkbenchNodeSchema).min(2),
    files: z.array(WorkbenchFileSchema).min(1),
    steps: z.array(WorkbenchStepSchema).min(2),
    presets: z.record(z.string().min(1), WorkbenchPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
    if (nodeIds.size !== config.nodes.length) {
      ctx.addIssue({ code: "custom", path: ["nodes"], message: "node ids must be unique" });
    }
    config.steps.forEach((step, idx) => {
      if (step.stepIndex !== idx) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", idx, "stepIndex"],
          message: `stepIndex must equal ${idx}`,
        });
      }
      if (!nodeIds.has(step.nodeId)) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", idx, "nodeId"],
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
    for (const [presetId, preset] of Object.entries(config.presets)) {
      if (preset.stepIndex >= config.steps.length) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", presetId, "stepIndex"],
          message: "preset stepIndex out of range",
        });
      }
    }
    if (config.initialStepIndex >= config.steps.length) {
      ctx.addIssue({ code: "custom", path: ["initialStepIndex"], message: "out of range" });
    }
  });

export type ToolSchemaWorkbenchConfig = z.infer<typeof ToolSchemaWorkbenchConfigSchema>;

export type ToolDiagnosticSeverity = "error" | "warning";

export interface ToolDiagnostic {
  readonly code: string;
  readonly severity: ToolDiagnosticSeverity;
  readonly message: string;
  readonly targetNodeId: string;
  readonly line: number;
  readonly toolName?: string;
}

export interface ToolChoiceCompatibilityResult {
  readonly status: "ok" | "warning" | "error_400";
  readonly httpStatus: 200 | 400;
  readonly headline: string;
  readonly message: string;
}

export interface WorkbenchFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface WorkbenchRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface ToolSchemaWorkbenchState {
  readonly stepIndex: number;
  readonly toolsJson: string;
  readonly systemPromptKeywordConflict: boolean;
  readonly modelId: ClaudeModelId;
  readonly thinkingMode: ThinkingMode;
  readonly toolChoiceType: ToolChoiceType;
  readonly forcedToolName: string | null;
  readonly disableParallelToolUse: boolean;
  readonly strictToolsRequired: boolean;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: WorkbenchFocusTarget | null;
  readonly recentActions: readonly WorkbenchRecordedAction[];
}

export type ToolSchemaWorkbenchAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setToolsJson"; readonly toolsJson: string }
  | { readonly type: "setSystemPromptConflict"; readonly active: boolean }
  | { readonly type: "setModel"; readonly modelId: ClaudeModelId }
  | { readonly type: "setThinkingMode"; readonly thinkingMode: ThinkingMode }
  | { readonly type: "setToolChoice"; readonly toolChoiceType: ToolChoiceType }
  | { readonly type: "setForcedToolName"; readonly toolName: string | null }
  | { readonly type: "setDisableParallel"; readonly active: boolean }
  | { readonly type: "setStrictRequired"; readonly active: boolean }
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
