/**
 * mcp-protocol-inspector — standalone client-safe Zod config, state, and wire-frame schemas.
 *
 * Reusable across CCAR-F Tasks 2.2 (structured MCP errors & isError vs empty result),
 * 2.4 (Tools/Resources/Prompts primitives, .mcp.json scope precedence & stateless 2026-07-28 wire frames),
 * and 2.5 (Claude Code built-in tool selection & Edit unique-anchor fallback).
 * Keep standalone and client-safe with no curriculum schema imports.
 */

import { z } from "zod";

export const MCP_INSPECTOR_MODES = [
  "error_routing",
  "config_and_primitives",
  "builtin_selection",
] as const;
export type McpInspectorMode = (typeof MCP_INSPECTOR_MODES)[number];

export const MCP_PROTOCOL_REVISIONS = ["2025-11-25", "2026-07-28"] as const;
export type McpProtocolRevision = (typeof MCP_PROTOCOL_REVISIONS)[number];

export const MCP_PRIMITIVE_KINDS = ["tools", "resources", "prompts"] as const;
export type McpPrimitiveKind = (typeof MCP_PRIMITIVE_KINDS)[number];

export const MCP_ERROR_CATEGORIES = [
  "transient",
  "validation",
  "business",
  "permission",
  "empty_result",
] as const;
export type McpErrorCategory = (typeof MCP_ERROR_CATEGORIES)[number];

export const MCP_SCOPE_LEVELS = ["user", "project", "local", "managed"] as const;
export type McpScopeLevel = (typeof MCP_SCOPE_LEVELS)[number];

export const BUILTIN_TOOL_NAMES = [
  "Grep",
  "Glob",
  "Read",
  "Edit",
  "Write",
  "Bash",
  "Read+Write",
] as const;
export type BuiltinToolName = (typeof BUILTIN_TOOL_NAMES)[number];

export const InspectorRuntimeNoteSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(10),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sourceUrl: z.string().url(),
  })
  .strict();

export const McpErrorCaseSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(2),
    category: z.enum(MCP_ERROR_CATEGORIES),
    isError: z.boolean(),
    isRetryable: z.boolean(),
    structured: z.boolean(),
    message: z.string().min(3),
  })
  .strict();
export type McpErrorCase = z.infer<typeof McpErrorCaseSchema>;

export const McpPrimitiveDefSchema = z
  .object({
    kind: z.enum(MCP_PRIMITIVE_KINDS),
    title: z.string().min(1),
    summary: z.string().min(5),
    samplePayload: z.string().min(2),
  })
  .strict();
export type McpPrimitiveDef = z.infer<typeof McpPrimitiveDefSchema>;

export const McpScopeEntrySchema = z
  .object({
    scope: z.enum(MCP_SCOPE_LEVELS),
    sourcePath: z.string().min(1),
    serverName: z.string().min(1),
    transportType: z.enum(["http", "stdio", "streamable-http"]).optional(),
    url: z.string().optional(),
    authHeader: z.string().optional(),
    hasHardcodedSecret: z.boolean(),
    timeoutMs: z.number().int().min(1000).optional(),
  })
  .strict();
export type McpScopeEntry = z.infer<typeof McpScopeEntrySchema>;

export const BuiltinTaskDefSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(5),
    recommendedTool: z.enum(BUILTIN_TOOL_NAMES),
    fallbackTool: z.enum(BUILTIN_TOOL_NAMES),
    why: z.string().min(5),
  })
  .strict();
export type BuiltinTaskDef = z.infer<typeof BuiltinTaskDefSchema>;

export const InspectorNodeSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(1),
    role: z.string().min(1),
  })
  .strict();

export const InspectorFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const InspectorStepSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    nodeId: z.string().min(1),
    title: z.string().min(3),
    summary: z.string().min(5),
  })
  .strict();

export const InspectorPresetSchema = z
  .object({
    stepIndex: z.number().int().min(0),
    protocolRevision: z.enum(MCP_PROTOCOL_REVISIONS),
    activePrimitive: z.enum(MCP_PRIMITIVE_KINDS),
    selectedErrorCaseId: z.string().min(1),
    useStructuredErrors: z.boolean(),
    conflateEmptyAsError: z.boolean(),
    enableLocalRetry: z.boolean(),
    includeProjectScope: z.boolean(),
    includeLocalOverride: z.boolean(),
    includeManagedOverride: z.boolean(),
    useHardcodedSecret: z.boolean(),
    omitHttpType: z.boolean(),
    emptyStringEnvTrap: z.boolean(),
    exposeResourcesCatalog: z.boolean(),
    selectedBuiltinTaskId: z.string().min(1),
    chosenBuiltinTool: z.enum(BUILTIN_TOOL_NAMES),
    editAnchorUnique: z.boolean(),
  })
  .strict();

export const McpProtocolInspectorConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    scenarioLabel: z.string().min(1),
    mode: z.enum(MCP_INSPECTOR_MODES),
    initialStepIndex: z.number().int().min(0),
    protocolRevision: z.enum(MCP_PROTOCOL_REVISIONS),
    activePrimitive: z.enum(MCP_PRIMITIVE_KINDS),
    errorCases: z.array(McpErrorCaseSchema).min(1),
    primitives: z.array(McpPrimitiveDefSchema).min(3),
    scopeEntries: z.array(McpScopeEntrySchema).min(1),
    builtinTasks: z.array(BuiltinTaskDefSchema).min(1),
    envValues: z.record(z.string(), z.string()),
    runtimeNotes: z.array(InspectorRuntimeNoteSchema).default([]),
    nodes: z.array(InspectorNodeSchema).min(2),
    files: z.array(InspectorFileSchema).min(1),
    steps: z.array(InspectorStepSchema).min(2),
    presets: z.record(z.string().min(1), InspectorPresetSchema),
  })
  .strict()
  .superRefine((config, ctx) => {
    const nodeIds = new Set(config.nodes.map((n) => n.id));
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

export type McpProtocolInspectorConfig = z.infer<typeof McpProtocolInspectorConfigSchema>;

export interface InspectorFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface InspectorRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface McpProtocolInspectorState {
  readonly stepIndex: number;
  readonly protocolRevision: McpProtocolRevision;
  readonly activePrimitive: McpPrimitiveKind;
  readonly selectedErrorCaseId: string;
  readonly useStructuredErrors: boolean;
  readonly conflateEmptyAsError: boolean;
  readonly enableLocalRetry: boolean;
  readonly includeProjectScope: boolean;
  readonly includeLocalOverride: boolean;
  readonly includeManagedOverride: boolean;
  readonly useHardcodedSecret: boolean;
  readonly omitHttpType: boolean;
  readonly emptyStringEnvTrap: boolean;
  readonly exposeResourcesCatalog: boolean;
  readonly selectedBuiltinTaskId: string;
  readonly chosenBuiltinTool: BuiltinToolName;
  readonly editAnchorUnique: boolean;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: InspectorFocusTarget | null;
  readonly recentActions: readonly InspectorRecordedAction[];
}

export type McpProtocolInspectorAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | { readonly type: "setProtocolRevision"; readonly revision: McpProtocolRevision }
  | { readonly type: "setPrimitive"; readonly primitive: McpPrimitiveKind }
  | { readonly type: "selectErrorCase"; readonly errorCaseId: string }
  | { readonly type: "setFlag"; readonly flag: BooleanStateFlag; readonly value: boolean }
  | { readonly type: "selectBuiltinTask"; readonly taskId: string }
  | { readonly type: "setChosenBuiltinTool"; readonly tool: BuiltinToolName }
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

export type BooleanStateFlag =
  | "useStructuredErrors"
  | "conflateEmptyAsError"
  | "enableLocalRetry"
  | "includeProjectScope"
  | "includeLocalOverride"
  | "includeManagedOverride"
  | "useHardcodedSecret"
  | "omitHttpType"
  | "emptyStringEnvTrap"
  | "exposeResourcesCatalog"
  | "editAnchorUnique";
