/**
 * reliability-escalation-router — declarative engine config, controls, and state shapes (ADR-0001).
 *
 * Framework-free and isomorphic: shared by the pure engine, client view, and `curriculum:verify`.
 * Covers CCAR-F Tasks 5.2 (escalation & ambiguity), 5.3 (multi-agent error propagation),
 * 5.5 (human review & confidence calibration), and 5.6 (provenance & conflict synthesis).
 */

import { z } from "zod";

const WidgetIsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const WidgetRuntimeNoteSchema = z
  .object({
    id: z.string().regex(/^RN-\d{2,3}$/),
    title: z.string().min(4).max(160),
    examTruth: z.string().min(10),
    runtimeBehavior: z.string().min(10),
    verifiedAt: WidgetIsoDateSchema,
    sourceUrl: z.string().url(),
    additionalSourceUrls: z.array(z.string().url()).optional(),
    examBlueprintVersion: z.string().optional(),
    scope: z.literal("runtime-note"),
    affectedTaskStatements: z.array(z.string()).min(1).optional(),
  })
  .strict();

export const RELIABILITY_NODE_IDS = [
  "node_routing_gate",
  "node_human_handoff",
  "node_disambiguation",
  "node_error_envelope",
  "node_coverage_report",
  "node_calibration_matrix",
  "node_audit_sampler",
  "node_provenance_ledger",
  "node_runtime_notes",
] as const;

export type ReliabilityNodeId = (typeof RELIABILITY_NODE_IDS)[number];

export const ReliabilityControlsSchema = z
  .object({
    routingMode: z.enum(["explicit_criteria", "sentiment_proxy", "raw_confidence_proxy"]),
    honorExplicitHumanImmediately: z.boolean(),
    multiMatchBehavior: z.enum(["request_identifiers", "heuristic_most_recent"]),
    includeStructuredHandoff: z.boolean(),
    localTransientRetry: z.boolean(),
    structuredErrorEnvelope: z.boolean(),
    distinguishEmptyFromFailure: z.boolean(),
    gracefulPartialSynthesis: z.boolean(),
    emitCoverageAnnotations: z.boolean(),
    segmentLevelValidation: z.boolean(),
    labeledSetCalibration: z.boolean(),
    routeConflictsToHuman: z.boolean(),
    stratifiedSamplingPct: z.number().int().min(0).max(25),
    preserveClaimSourceMap: z.boolean(),
    conflictAnnotationMode: z.enum(["established_vs_contested", "pick_single_value"]),
    requireTemporalDates: z.boolean(),
    formatMatchedRendering: z.boolean(),
  })
  .strict();

export type ReliabilityControls = z.infer<typeof ReliabilityControlsSchema>;
export type ReliabilityControlField = keyof ReliabilityControls;

export const EscalationCaseSpecSchema = z
  .object({
    index: z.number().int().min(0),
    label: z.string().min(3).max(120),
    caseKind: z.enum([
      "explicit_human_request",
      "frustrated_solvable",
      "policy_gap",
      "multi_match",
      "stalled_progress",
    ]),
    description: z.string().min(5).max(260),
    sentimentScore: z.number().min(-1).max(1),
    rawSelfConfidence: z.number().min(0).max(1),
    policyStatus: z.enum(["covered", "policy_gap", "exception"]),
    matchCount: z.number().int().min(1).max(20),
    stalled: z.boolean(),
    expectedDecision: z.enum([
      "escalate_immediately",
      "acknowledge_and_resolve",
      "escalate_policy_gap",
      "request_disambiguating_identifier",
      "escalate_stalled",
    ]),
  })
  .strict();

export type EscalationCaseSpec = z.infer<typeof EscalationCaseSpecSchema>;

export const SubagentWorkerSpecSchema = z
  .object({
    index: z.number().int().min(0),
    id: z.string().min(1),
    name: z.string().min(2),
    outcome: z.enum([
      "success",
      "valid_empty",
      "transient_timeout",
      "transient_503_with_partials",
      "unrecoverable_outage",
      "permission_denied",
    ]),
    partialCount: z.number().int().min(0),
    attemptedQuery: z.string().min(3).max(140),
  })
  .strict();

export type SubagentWorkerSpec = z.infer<typeof SubagentWorkerSpecSchema>;

export const CalibrationSegmentSpecSchema = z
  .object({
    index: z.number().int().min(0),
    id: z.string().min(1),
    label: z.string().min(2),
    fieldName: z.string().min(2),
    volumePct: z.number().int().min(1).max(100),
    actualAccuracyPct: z.number().int().min(0).max(100),
    rawConfidenceAvg: z.number().min(0).max(1),
    hasSourceConflict: z.boolean().default(false),
  })
  .strict();

export type CalibrationSegmentSpec = z.infer<typeof CalibrationSegmentSpecSchema>;

export const ProvenanceClaimSpecSchema = z
  .object({
    index: z.number().int().min(0),
    id: z.string().min(1),
    claimLabel: z.string().min(3).max(120),
    dataType: z.enum(["financial", "news", "technical"]),
    expectedFormat: z.enum(["table", "prose", "structured_list"]),
    sources: z
      .array(
        z
          .object({
            sourceName: z.string().min(2).max(80),
            url: z.string().min(8).max(160),
            publishedAt: WidgetIsoDateSchema,
            valueText: z.string().min(1).max(80),
            excerpt: z.string().min(5).max(160),
          })
          .strict(),
      )
      .min(1),
    conflictKind: z.enum(["consistent", "temporal_shift", "genuine_conflict"]),
  })
  .strict();

export type ProvenanceClaimSpec = z.infer<typeof ProvenanceClaimSpecSchema>;

export const ReliabilityArtifactFileSchema = z
  .object({
    fileId: z.string().min(1),
    filename: z.string().min(1),
    language: z.string().min(1),
    lines: z.array(z.string()).min(1),
  })
  .strict();

export const ReliabilityPresetDefinitionSchema = z
  .object({
    label: z.string().min(2),
    description: z.string().min(5),
    stepIndex: z.number().int().min(0),
    controls: ReliabilityControlsSchema,
  })
  .strict();

export const ReliabilityRouterConfigSchema = z
  .object({
    widgetId: z.string().min(1),
    variant: z.enum(["escalation", "error_propagation", "calibration", "provenance"]),
    title: z.string().min(4).max(140),
    escalationCases: z.array(EscalationCaseSpecSchema).default([]),
    workers: z.array(SubagentWorkerSpecSchema).default([]),
    segments: z.array(CalibrationSegmentSpecSchema).default([]),
    claims: z.array(ProvenanceClaimSpecSchema).default([]),
    files: z.array(ReliabilityArtifactFileSchema).default([]),
    presets: z.record(z.string().min(1), ReliabilityPresetDefinitionSchema),
    runtimeNotes: z.array(WidgetRuntimeNoteSchema).default([]),
  })
  .strict()
  .superRefine((config, ctx) => {
    const count =
      config.variant === "escalation"
        ? config.escalationCases.length
        : config.variant === "error_propagation"
          ? config.workers.length
          : config.variant === "calibration"
            ? config.segments.length
            : config.claims.length;

    if (count < 2) {
      ctx.addIssue({
        code: "custom",
        message: `reliability-escalation-router variant "${config.variant}" requires at least 2 items (got ${count})`,
      });
    }
    for (const required of ["reset", "broken", "reference_fix"] as const) {
      if (!config.presets[required]) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", required],
          message: `missing mandatory preset "${required}"`,
        });
      }
    }
    for (const [id, preset] of Object.entries(config.presets)) {
      if (count > 0 && preset.stepIndex >= count) {
        ctx.addIssue({
          code: "custom",
          path: ["presets", id, "stepIndex"],
          message: `preset "${id}" stepIndex ${preset.stepIndex} out of range (max ${count - 1})`,
        });
      }
    }
  });

export type ReliabilityRouterConfig = z.infer<typeof ReliabilityRouterConfigSchema>;

export interface ReliabilityFocusTarget {
  readonly kind: "node" | "lines";
  readonly id: string;
}

export interface ReliabilityRecordedAction {
  readonly type: string;
  readonly target?: string;
  readonly atMs: number;
}

export interface ReliabilityRouterState {
  readonly stepIndex: number;
  readonly controls: ReliabilityControls;
  readonly activePreset: string | null;
  readonly simplerViewActive: boolean;
  readonly playing: boolean;
  readonly focusTarget: ReliabilityFocusTarget | null;
  readonly recentActions: readonly ReliabilityRecordedAction[];
}

export type ReliabilityRouterAction = (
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
      readonly field: ReliabilityControlField;
      readonly value: ReliabilityControls[ReliabilityControlField];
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

export interface CaseRoutingOutcome {
  readonly index: number;
  readonly label: string;
  readonly decision: string;
  readonly expected: string;
  readonly correct: boolean;
  readonly rationale: string;
}

export interface ReliabilityMetrics {
  readonly itemCount: number;
  readonly correctDecisions: number;
  readonly routingAccuracyPct: number;
  readonly aggregateAccuracyPct: number;
  readonly worstSegmentAccuracyPct: number;
  readonly failClosed: boolean;
  readonly coverageAnnotated: boolean;
  readonly provenancePreserved: boolean;
  readonly silentFailures: number;
  readonly nuclearAborts: number;
  readonly uncalibratedAutoApprovals: number;
  readonly caseOutcomes: readonly CaseRoutingOutcome[];
  readonly brokenInvariants: readonly {
    readonly code: string;
    readonly targetId?: ReliabilityNodeId;
    readonly message: string;
  }[];
  readonly status: "healthy" | "degraded" | "critical";
  readonly headline: string;
  readonly detail: string;
}
