/**
 * context-window-budgeter — declarative engine config, settings, and state shapes (ADR-0001).
 *
 * Framework-free and isomorphic: shared by the pure engine, the client view, and
 * `curriculum:verify` dry-runs. Covers both CCAR-F Task 5.1 (conversation context, v1.2 sliding
 * windows & tool-definition overhead) and Task 5.4 (large codebase exploration).
 */

import { z } from "zod";

const WidgetRuntimeNoteSchema = z
  .object({
    id: z.string().regex(/^RN-\d{2,3}$/),
    title: z.string().min(4).max(160),
    examTruth: z.string().min(10),
    runtimeBehavior: z.string().min(10),
    verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    sourceUrl: z.string().url(),
    additionalSourceUrls: z.array(z.string().url()).optional(),
    examBlueprintVersion: z.string().optional(),
    scope: z.literal("runtime-note"),
    affectedTaskStatements: z.array(z.string()).min(1).optional(),
  })
  .strict();

export const CONTEXT_BUDGETER_NODE_IDS = [
  "node_system_prompt",
  "node_tool_definitions",
  "node_case_facts",
  "node_sliding_window",
  "node_tool_outputs",
  "node_lost_in_middle",
  "node_exploration_artifacts",
  "node_runtime_notes",
] as const;

export type ContextBudgeterNodeId = (typeof CONTEXT_BUDGETER_NODE_IDS)[number];

export const ContextBudgetControlsSchema = z
  .object({
    registeredToolCount: z.number().int().min(1).max(100),
    pinCaseFacts: z.boolean(),
    trimToolOutputs: z.boolean(),
    slidingWindowEnabled: z.boolean(),
    slidingWindowTurns: z.number().int().min(2).max(20),
    summaryFirstHeaders: z.boolean(),
    subagentIsolation: z.boolean(),
    scratchpadEnabled: z.boolean(),
    phaseSummaryEnabled: z.boolean(),
    crashRecoveryManifest: z.boolean(),
    compactApplied: z.boolean(),
  })
  .strict();

export type ContextBudgetControls = z.infer<typeof ContextBudgetControlsSchema>;
export type ContextBudgetControlField = keyof ContextBudgetControls;

export const ContextStepSchema = z
  .object({
    index: z.number().int().min(0),
    turnNumber: z.number().int().min(1),
    label: z.string().min(3).max(120),
    description: z.string().min(5).max(260),
    toolCallsSoFar: z.number().int().min(0),
    retrievedDocsSoFar: z.number().int().min(0),
    summarizationPasses: z.number().int().min(0),
  })
  .strict();

export type ContextStep = z.infer<typeof ContextStepSchema>;

export const TrackedFactSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().min(2).max(100),
    exactValue: z.string().min(1).max(80),
    softenedValue: z.string().min(1).max(80),
    introducedAtTurn: z.number().int().min(1),
  })
  .strict();

export type TrackedFact = z.infer<typeof TrackedFactSchema>;

export const ContextArtifactFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export type ContextArtifactFile = z.infer<typeof ContextArtifactFileSchema>;

export const ContextPresetDefinitionSchema = z
  .object({
    label: z.string().min(2),
    description: z.string().min(5),
    stepIndex: z.number().int().min(0),
    controls: ContextBudgetControlsSchema,
  })
  .strict();

export type ContextPresetDefinition = z.infer<typeof ContextPresetDefinitionSchema>;

export const ContextWindowBudgeterConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    variant: z.enum(["conversation", "codebase"]),
    title: z.string().min(4).max(140),
    windowBudgetTokens: z.number().int().min(10_000).max(1_000_000),
    systemPromptTokens: z.number().int().min(500).max(50_000),
    avgToolSchemaTokens: z.number().int().min(100).max(3_000),
    rawToolOutputTokensPerCall: z.number().int().min(500).max(25_000),
    trimmedToolOutputTokensPerCall: z.number().int().min(100).max(5_000),
    historyTokensPerTurn: z.number().int().min(200).max(10_000),
    retrievalTokensPerTurn: z.number().int().min(0).max(10_000),
    caseFactsTokens: z.number().int().min(200).max(5_000),
    steps: z.array(ContextStepSchema).min(2),
    trackedFacts: z.array(TrackedFactSchema).min(1),
    files: z.array(ContextArtifactFileSchema).default([]),
    presets: z.record(z.string().min(1), ContextPresetDefinitionSchema),
    runtimeNotes: z.array(WidgetRuntimeNoteSchema).default([]),
  })
  .strict()
  .superRefine((config, ctx) => {
    for (const required of ["reset", "broken", "reference_fix"] as const) {
      if (!config.presets[required]) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", required],
          message: `ContextWindowBudgeter missing mandatory preset "${required}"`,
        });
      }
    }
    config.steps.forEach((step, idx) => {
      if (step.index !== idx) {
        ctx.addIssue({
          code: "custom",
          path: ["steps", idx, "index"],
          message: `steps[${idx}].index must equal ${idx}`,
        });
      }
    });
    for (const [id, preset] of Object.entries(config.presets)) {
      if (preset.stepIndex >= config.steps.length) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", id, "stepIndex"],
          message: `preset "${id}" stepIndex ${preset.stepIndex} out of range`,
        });
      }
    }
  });

export type ContextWindowBudgeterConfig = z.infer<typeof ContextWindowBudgeterConfigSchema>;

export interface ContextFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface ContextRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface ContextWindowBudgeterState {
  readonly stepIndex: number;
  readonly controls: ContextBudgetControls;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: ContextFocusTarget | null;
  readonly recentActions: readonly ContextRecordedAction[];
}

export type ContextWindowBudgeterAction = (
  | { readonly type: "next" }
  | { readonly type: "prev" }
  | { readonly type: "play" }
  | { readonly type: "pause" }
  | { readonly type: "tick" }
  | { readonly type: "reset" }
  | { readonly type: "loadPreset"; readonly presetId: string }
  | { readonly type: "setStep"; readonly stepIndex: number }
  | {
      readonly type: "setControl";
      readonly field: ContextBudgetControlField;
      readonly value: ContextBudgetControls[ContextBudgetControlField];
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

export interface TokenSegment {
  readonly key:
    | "system"
    | "tool_defs"
    | "case_facts"
    | "history"
    | "retrieved"
    | "tool_outputs"
    | "artifacts";
  readonly label: string;
  readonly tokens: number;
  readonly nodeId: ContextBudgeterNodeId;
}

export interface FactIntegrityItem {
  readonly id: string;
  readonly label: string;
  readonly renderedValue: string;
  readonly exactValue: string;
  readonly intact: boolean;
}

export interface AttentionZone {
  readonly position: "start" | "middle" | "end";
  readonly label: string;
  readonly recallPct: number;
  readonly contentSummary: string;
}

export interface ContextBudgetMetrics {
  readonly totalTokens: number;
  readonly budgetTokens: number;
  readonly utilizationPct: number;
  readonly overBudget: boolean;
  readonly toolDefsTokens: number;
  readonly toolDefsSharePct: number;
  readonly toolOutputsTokens: number;
  readonly historyTokens: number;
  readonly retrievedTokens: number;
  readonly activeHistoryTurns: number;
  readonly retainedFactsCount: number;
  readonly totalIntroducedFactsCount: number;
  readonly factIntegrityPct: number;
  readonly middleRecallPct: number;
  readonly typicalPatternsDriftRisk: "low" | "moderate" | "high";
  readonly crashRecoverable: boolean;
  readonly segments: readonly TokenSegment[];
  readonly factItems: readonly FactIntegrityItem[];
  readonly attentionZones: readonly AttentionZone[];
  readonly brokenInvariants: readonly {
    readonly code: string;
    readonly targetId?: ContextBudgeterNodeId;
    readonly message: string;
  }[];
  readonly status: "healthy" | "degraded" | "critical";
  readonly headline: string;
  readonly detail: string;
}
