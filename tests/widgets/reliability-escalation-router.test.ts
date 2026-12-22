import { describe, expect, it } from "vitest";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import {
  computeReliabilityMetrics,
  engine,
} from "@/widgets/engines/reliability-escalation-router/engine";
import type { ReliabilityRouterConfig } from "@/widgets/engines/reliability-escalation-router/schema";
import { createWidgetRuntime, runTutorCommand, undoLastTutorCommand } from "@/widgets/runtime";

const ESCALATION_CONFIG: ReliabilityRouterConfig = {
  widgetId: "widget-test-5-2",
  variant: "escalation",
  title: "Escalation & Ambiguity Policy Router",
  escalationCases: [
    {
      index: 0,
      label: "Explicit human request",
      caseKind: "explicit_human_request",
      description: "Caller asks immediately to speak with a licensed compliance specialist.",
      sentimentScore: -0.2,
      rawSelfConfidence: 0.92,
      policyStatus: "covered",
      matchCount: 1,
      stalled: false,
      expectedDecision: "escalate_immediately",
    },
    {
      index: 1,
      label: "Frustrated but solvable billing question",
      caseKind: "frustrated_solvable",
      description:
        "Caller vents frustration about a duplicate invoice covered by standard refund policy.",
      sentimentScore: -0.82,
      rawSelfConfidence: 0.78,
      policyStatus: "covered",
      matchCount: 1,
      stalled: false,
      expectedDecision: "acknowledge_and_resolve",
    },
    {
      index: 2,
      label: "Policy gap / undocumented exception",
      caseKind: "policy_gap",
      description:
        "Caller requests a customs-bond fee waiver not mentioned in the carrier handbook.",
      sentimentScore: 0.05,
      rawSelfConfidence: 0.89,
      policyStatus: "policy_gap",
      matchCount: 1,
      stalled: false,
      expectedDecision: "escalate_policy_gap",
    },
    {
      index: 3,
      label: "Multiple matching accounts",
      caseKind: "multi_match",
      description: "Lookup returns 3 distinct organizations matching the name 'Northstar'.",
      sentimentScore: 0.1,
      rawSelfConfidence: 0.72,
      policyStatus: "covered",
      matchCount: 3,
      stalled: false,
      expectedDecision: "request_disambiguating_identifier",
    },
    {
      index: 4,
      label: "Stalled investigation",
      caseKind: "stalled_progress",
      description:
        "Three verification attempts returned conflicting statuses with no resolution path.",
      sentimentScore: -0.1,
      rawSelfConfidence: 0.55,
      policyStatus: "covered",
      matchCount: 1,
      stalled: true,
      expectedDecision: "escalate_stalled",
    },
  ],
  workers: [],
  segments: [],
  claims: [],
  files: [
    {
      fileId: "escalation-router.ts",
      filename: "escalation-router.ts",
      language: "typescript",
      lines: [
        "if (turn.explicitHumanRequest) return escalateImmediately(handoffPacket);",
        "if (lookup.matches.length > 1) return askForIdentifier(lookup.matches.length);",
        "if (policy.status === 'policy_gap' || policy.status === 'exception') return escalate(handoffPacket);",
        "if (session.stalled) return escalate(handoffPacket);",
        "return acknowledgeAndResolve(caseData);",
      ],
    },
  ],
  presets: {
    reset: {
      label: "Reset",
      description: "Explicit criteria policy starting at case 1.",
      stepIndex: 0,
      controls: {
        routingMode: "explicit_criteria",
        honorExplicitHumanImmediately: true,
        multiMatchBehavior: "request_identifiers",
        includeStructuredHandoff: true,
        localTransientRetry: true,
        structuredErrorEnvelope: true,
        distinguishEmptyFromFailure: true,
        gracefulPartialSynthesis: true,
        emitCoverageAnnotations: true,
        segmentLevelValidation: true,
        labeledSetCalibration: true,
        routeConflictsToHuman: true,
        stratifiedSamplingPct: 10,
        preserveClaimSourceMap: true,
        conflictAnnotationMode: "established_vs_contested",
        requireTemporalDates: true,
        formatMatchedRendering: true,
      },
    },
    broken: {
      label: "Load Broken State",
      description: "Uses sentiment proxy, delays explicit requests, guesses duplicate matches.",
      stepIndex: 1,
      controls: {
        routingMode: "sentiment_proxy",
        honorExplicitHumanImmediately: false,
        multiMatchBehavior: "heuristic_most_recent",
        includeStructuredHandoff: false,
        localTransientRetry: false,
        structuredErrorEnvelope: false,
        distinguishEmptyFromFailure: false,
        gracefulPartialSynthesis: false,
        emitCoverageAnnotations: false,
        segmentLevelValidation: false,
        labeledSetCalibration: false,
        routeConflictsToHuman: false,
        stratifiedSamplingPct: 0,
        preserveClaimSourceMap: false,
        conflictAnnotationMode: "pick_single_value",
        requireTemporalDates: false,
        formatMatchedRendering: false,
      },
    },
    reference_fix: {
      label: "Load Reference Fix",
      description:
        "Explicit escalation criteria, immediate human handoff, identifier disambiguation.",
      stepIndex: 2,
      controls: {
        routingMode: "explicit_criteria",
        honorExplicitHumanImmediately: true,
        multiMatchBehavior: "request_identifiers",
        includeStructuredHandoff: true,
        localTransientRetry: true,
        structuredErrorEnvelope: true,
        distinguishEmptyFromFailure: true,
        gracefulPartialSynthesis: true,
        emitCoverageAnnotations: true,
        segmentLevelValidation: true,
        labeledSetCalibration: true,
        routeConflictsToHuman: true,
        stratifiedSamplingPct: 10,
        preserveClaimSourceMap: true,
        conflictAnnotationMode: "established_vs_contested",
        requireTemporalDates: true,
        formatMatchedRendering: true,
      },
    },
  },
  runtimeNotes: [],
};

const ESCALATION_GOAL = {
  id: "goal-test-5-2",
  title: "Replace Proxy Escalation with Explicit Fail-Closed Criteria",
  prompt:
    "Honor explicit human requests immediately, reject sentiment/raw-confidence proxies, ask for extra identifiers on multi-match lookups, and attach structured handoff context.",
  successCriteriaSummary: "All 4 escalation policy safeguards enabled.",
  checks: [
    {
      code: "EXPLICIT_CRITERIA",
      description:
        "Use explicit escalation criteria instead of sentiment or raw confidence proxies",
      field: "routingMode",
      expected: "explicit_criteria",
    },
    {
      code: "IMMEDIATE_HUMAN",
      description: "Honor explicit human requests immediately without probing first",
      field: "honorExplicitHumanImmediately",
      expected: true,
    },
    {
      code: "MULTI_MATCH_DISAMBIGUATION",
      description: "Request additional identifiers when lookups return multiple matches",
      field: "multiMatchBehavior",
      expected: "request_identifiers",
    },
    {
      code: "STRUCTURED_HANDOFF",
      description: "Attach a structured handoff packet on fail-closed escalations",
      field: "includeStructuredHandoff",
      expected: true,
    },
  ],
};

describe("reliability-escalation-router — Slice 1: contract dry-run", () => {
  it("passes runWidgetContractDryRun with bounded <=400-token snapshots", () => {
    expect(engine.kind).toBe("reliability-escalation-router");
    const dryRun = runWidgetContractDryRun(engine, ESCALATION_CONFIG, ESCALATION_GOAL);
    expect(dryRun.errors).toEqual([]);
    expect(dryRun.passed).toBe(true);
    expect(dryRun.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);

    const snap = engine.serializeForTutor(
      engine.init(ESCALATION_CONFIG, "reset"),
      ESCALATION_CONFIG,
      "lesson",
    );
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });
});

describe("reliability-escalation-router — Slices 2 & 3: all 4 variants, fail-closed routing & Tutor commands", () => {
  it("distinguishes explicit escalation criteria from miscalibrated sentiment and raw confidence proxies", () => {
    const sentimentState = engine.init(ESCALATION_CONFIG, "broken");
    const sentimentMetrics = computeReliabilityMetrics(sentimentState, ESCALATION_CONFIG);
    expect(sentimentMetrics.failClosed).toBe(false);
    expect(sentimentMetrics.correctDecisions).toBe(0);

    const rawConfState = engine.reduce(
      sentimentState,
      { type: "setControl", field: "routingMode", value: "raw_confidence_proxy" },
      ESCALATION_CONFIG,
    );
    const rawMetrics = computeReliabilityMetrics(rawConfState, ESCALATION_CONFIG);
    // Policy gap has rawSelfConfidence 0.89 -> falsely auto-resolved under raw confidence proxy.
    const policyGapOutcome = rawMetrics.caseOutcomes.find(
      (o) => o.label === "Policy gap / undocumented exception",
    );
    expect(policyGapOutcome?.correct).toBe(false);
    expect(rawMetrics.failClosed).toBe(false);

    const fixedMetrics = computeReliabilityMetrics(
      engine.init(ESCALATION_CONFIG, "reference_fix"),
      ESCALATION_CONFIG,
    );
    expect(fixedMetrics.failClosed).toBe(true);
    expect(fixedMetrics.correctDecisions).toBe(5);
  });

  it("handles error_propagation variant: valid empty vs outage, local retry, no silent masking or nuclear aborts", () => {
    const config: ReliabilityRouterConfig = {
      ...ESCALATION_CONFIG,
      widgetId: "widget-test-5-3",
      variant: "error_propagation",
      escalationCases: [],
      workers: [
        {
          index: 0,
          id: "w1",
          name: "Filings Worker",
          outcome: "success",
          partialCount: 0,
          attemptedQuery: "10-K",
        },
        {
          index: 1,
          id: "w2",
          name: "Sanctions Worker",
          outcome: "valid_empty",
          partialCount: 0,
          attemptedQuery: "OFAC match",
        },
        {
          index: 2,
          id: "w3",
          name: "Patent Worker",
          outcome: "transient_503_with_partials",
          partialCount: 2,
          attemptedQuery: "USPTO filings",
        },
        {
          index: 3,
          id: "w4",
          name: "News Archive",
          outcome: "unrecoverable_outage",
          partialCount: 0,
          attemptedQuery: "2024 press",
        },
      ],
    };
    const broken = computeReliabilityMetrics(engine.init(config, "broken"), config);
    expect(broken.nuclearAborts).toBe(2);
    expect(broken.correctDecisions).toBe(1);

    const fixed = computeReliabilityMetrics(engine.init(config, "reference_fix"), config);
    expect(fixed.nuclearAborts).toBe(0);
    expect(fixed.silentFailures).toBe(0);
    expect(fixed.coverageAnnotated).toBe(true);
    expect(fixed.correctDecisions).toBe(4);
  });

  it("handles calibration variant: detects aggregate 97% masking rare-segment failure and enforces stratified sampling", () => {
    const config: ReliabilityRouterConfig = {
      ...ESCALATION_CONFIG,
      widgetId: "widget-test-5-5",
      variant: "calibration",
      escalationCases: [],
      segments: [
        {
          index: 0,
          id: "s1",
          label: "Standard Invoices",
          fieldName: "total_amount",
          volumePct: 90,
          actualAccuracyPct: 99,
          rawConfidenceAvg: 0.96,
          hasSourceConflict: false,
        },
        {
          index: 1,
          id: "s2",
          label: "Handwritten Riders",
          fieldName: "effective_date",
          volumePct: 10,
          actualAccuracyPct: 79,
          rawConfidenceAvg: 0.92,
          hasSourceConflict: true,
        },
      ],
      presets: Object.fromEntries(
        Object.entries(ESCALATION_CONFIG.presets).map(([id, preset]) => [
          id,
          { ...preset, stepIndex: id === "reset" ? 0 : 1 },
        ]),
      ),
    };
    const broken = computeReliabilityMetrics(engine.init(config, "broken"), config);
    // 0.9*99 + 0.1*79 = 97% aggregate masking a 79% rare segment.
    expect(broken.aggregateAccuracyPct).toBe(97);
    expect(broken.worstSegmentAccuracyPct).toBe(79);
    expect(broken.uncalibratedAutoApprovals).toBe(1);

    const fixed = computeReliabilityMetrics(engine.init(config, "reference_fix"), config);
    expect(fixed.uncalibratedAutoApprovals).toBe(0);
    expect(fixed.failClosed).toBe(true);
    expect(fixed.correctDecisions).toBe(2);

    const goal = {
      id: "goal-cal-5-5",
      title: "Calibrate Review Routing",
      prompt: "Validate by segment, calibrate thresholds, route conflicts, and audit >= 5%.",
      successCriteriaSummary: "All 4 checks passing.",
      checks: [
        {
          code: "SEG_VAL",
          description: "Segment-level validation",
          field: "segmentLevelValidation",
          expected: true,
        },
        {
          code: "AUDIT",
          description: "Stratified sampling >= 5%",
          field: "stratifiedSamplingPct",
          expected: 5,
        },
      ],
    };
    expect(runWidgetContractDryRun(engine, config, goal).passed).toBe(true);
  });

  it("handles provenance variant: claim-source map, temporal dates, contested conflict flags, and format matching", () => {
    const config: ReliabilityRouterConfig = {
      ...ESCALATION_CONFIG,
      widgetId: "widget-test-5-6",
      variant: "provenance",
      escalationCases: [],
      claims: [
        {
          index: 0,
          id: "c1",
          claimLabel: "Grid Capacity Forecast",
          dataType: "financial",
          expectedFormat: "table",
          sources: [
            {
              sourceName: "ISO Report A",
              url: "https://example.org/a",
              publishedAt: "2026-09-01",
              valueText: "42.1 GW",
              excerpt: "Projected 2027 peak capacity is 42.1 GW.",
            },
            {
              sourceName: "Regulator Brief B",
              url: "https://example.org/b",
              publishedAt: "2026-09-14",
              valueText: "38.7 GW",
              excerpt: "Adjusted 2027 peak capacity stands at 38.7 GW.",
            },
          ],
          conflictKind: "genuine_conflict",
        },
        {
          index: 1,
          id: "c2",
          claimLabel: "Outage Incident Timeline",
          dataType: "news",
          expectedFormat: "prose",
          sources: [
            {
              sourceName: "Utility Notice",
              url: "https://example.org/c",
              publishedAt: "2026-02-10",
              valueText: "11% reserves",
              excerpt: "Reserves dipped to 11% in Q1 2026.",
            },
          ],
          conflictKind: "temporal_shift",
        },
      ],
    };
    const broken = computeReliabilityMetrics(engine.init(config, "broken"), config);
    expect(broken.provenancePreserved).toBe(false);
    expect(broken.correctDecisions).toBe(0);

    const fixed = computeReliabilityMetrics(engine.init(config, "reference_fix"), config);
    expect(fixed.provenancePreserved).toBe(true);
    expect(fixed.correctDecisions).toBe(2);
  });

  it("supports undoable Tutor commands, atomic patch rejection, playback, and review-mode locking", () => {
    const rt0 = createWidgetRuntime(engine, ESCALATION_CONFIG, "lesson", "broken");
    const patched = runTutorCommand(
      engine,
      ESCALATION_CONFIG,
      rt0,
      {
        type: "applyConfigPatch",
        patch: { routingMode: "explicit_criteria", honorExplicitHumanImmediately: true },
      },
      100,
    );
    expect(patched.result.applied).toBe(true);
    expect(patched.runtime.widget.controls.routingMode).toBe("explicit_criteria");

    const undone = undoLastTutorCommand(patched.runtime);
    expect(undone.widget.controls.routingMode).toBe("sentiment_proxy");

    const badPatch = runTutorCommand(
      engine,
      ESCALATION_CONFIG,
      rt0,
      { type: "applyConfigPatch", patch: { routingMode: "explicit_criteria", unknownKnob: 42 } },
      200,
    );
    expect(badPatch.result.applied).toBe(false);
    expect(badPatch.runtime.widget).toEqual(rt0.widget);

    const badSampling = runTutorCommand(
      engine,
      ESCALATION_CONFIG,
      rt0,
      { type: "applyConfigPatch", patch: { stratifiedSamplingPct: 80 } },
      220,
    );
    expect(badSampling.result.applied).toBe(false);

    const reviewRt = createWidgetRuntime(engine, ESCALATION_CONFIG, "review", "broken");
    expect(
      runTutorCommand(
        engine,
        ESCALATION_CONFIG,
        reviewRt,
        { type: "loadPreset", presetId: "reference_fix" },
        300,
      ).result.applied,
    ).toBe(false);

    let s = engine.init(ESCALATION_CONFIG, "reset");
    s = engine.reduce(s, { type: "play" }, ESCALATION_CONFIG);
    for (let i = 0; i < 6; i++) {
      s = engine.reduce(s, { type: "tick" }, ESCALATION_CONFIG);
    }
    expect(s.stepIndex).toBe(4);
    expect(s.playing).toBe(false);
    expect(engine.describeForA11y(s, ESCALATION_CONFIG).length).toBeGreaterThan(20);
  });
});
