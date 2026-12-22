import { describe, expect, it } from "vitest";
import {
  ACTIVE_BLUEPRINT_VERSION,
  EXAM_DOMAIN_IDS,
  type ExamDomainId,
  type ExamScenarioId,
  READINESS_DISCLAIMER,
} from "@/core/mock-exam/constants";
import {
  buildMockExamReport,
  computeDomainWeightedRetention,
  computeReadinessSnapshot,
  computeReadinessStaleness,
  computeSimulatedReadinessScore,
} from "@/core/mock-exam/scoring";

function makeAssigned60(
  scenarios: readonly [ExamScenarioId, ExamScenarioId, ExamScenarioId, ExamScenarioId],
) {
  // Exact 16 D1 / 11 D2 / 12 D3 / 12 D4 / 9 D5 distribution across 4 scenarios (20+20+10+10).
  const domains: ExamDomainId[] = [
    ...Array<ExamDomainId>(16).fill("D1"),
    ...Array<ExamDomainId>(11).fill("D2"),
    ...Array<ExamDomainId>(12).fill("D3"),
    ...Array<ExamDomainId>(12).fill("D4"),
    ...Array<ExamDomainId>(9).fill("D5"),
  ];
  const scenarioList: ExamScenarioId[] = [
    ...Array<ExamScenarioId>(20).fill(scenarios[0]),
    ...Array<ExamScenarioId>(20).fill(scenarios[1]),
    ...Array<ExamScenarioId>(10).fill(scenarios[2]),
    ...Array<ExamScenarioId>(10).fill(scenarios[3]),
  ];
  return domains.map((examDomain, i) => {
    const scenarioId = scenarioList[i];
    if (!scenarioId) {
      throw new Error(`Missing scenarioId at index ${i}`);
    }
    return {
      position: i + 1,
      itemId: `item-mock-test-${i + 1}`,
      scenarioId,
      examDomain,
      selectedDisplay: "A" as const,
      flagged: false,
      isCorrect: true,
    };
  });
}

describe("Simulated Readiness Score & Staleness (ADR-0008, ADR-0009)", () => {
  it("computes the piecewise-linear 100–1,000 scale conservatively anchored at 75% → 720", () => {
    expect(computeSimulatedReadinessScore(0)).toBe(100);
    expect(computeSimulatedReadinessScore(0.375)).toBe(410);
    expect(computeSimulatedReadinessScore(0.75)).toBe(720);
    expect(computeSimulatedReadinessScore(0.875)).toBe(860);
    expect(computeSimulatedReadinessScore(1)).toBe(1000);
    // Naive 100 + 900*p would give 775 at 75% and 720 at 68.9%; ours stays conservative!
    expect(computeSimulatedReadinessScore(0.69)).toBeLessThan(720);
    expect(() => computeSimulatedReadinessScore(-0.01)).toThrow(RangeError);
    expect(() => computeSimulatedReadinessScore(1.01)).toThrow(RangeError);
    expect(() => computeSimulatedReadinessScore(Number.NaN)).toThrow(RangeError);
  });

  it("scores unanswered items as 0 on the report while keeping memoryReviewEmitted false, and excludes Repeat Practice from readiness scores", () => {
    const base = makeAssigned60(["S1", "S2", "S3", "S5"]);
    // Mark first 15 items unanswered (45/60 correct = 75% raw; let's drop 15 across domains proportionally).
    // Specifically drop 4 D1 (12/16=0.75), 3 D2 (8/11), 3 D3 (9/12=0.75), 3 D4 (9/12=0.75), 2 D5 (7/9).
    const dropCounts: Record<ExamDomainId, number> = { D1: 4, D2: 3, D3: 3, D4: 3, D5: 2 };
    const items = base.map((item) => {
      if (dropCounts[item.examDomain] > 0) {
        dropCounts[item.examDomain] -= 1;
        return { ...item, selectedDisplay: null, isCorrect: false };
      }
      return item;
    });

    const strictReport = buildMockExamReport({
      mode: "strict",
      status: "timed_out",
      items,
    });
    expect(strictReport.scoreCorrect).toBe(45);
    expect(strictReport.scoreTotal).toBe(60);
    expect(strictReport.answeredCount).toBe(45);
    expect(strictReport.unansweredCount).toBe(15);
    expect(strictReport.disclaimer).toBe(READINESS_DISCLAIMER);
    expect(strictReport.memoryReviewCount).toBe(45);
    expect(strictReport.domainBreakdown.D1).toEqual({
      domain: "D1",
      correct: 12,
      answered: 12,
      total: 16,
      accuracy: 0.75,
    });
    // Blueprint-weighted accuracy: 0.27*(12/16) + 0.18*(8/11) + 0.20*(9/12) + 0.20*(9/12) + 0.15*(7/9)
    // = 0.2025 + 0.130909... + 0.15 + 0.15 + 0.116666... = 0.750075... -> 720!
    expect(strictReport.weightedAccuracy).toBeCloseTo(0.75007575, 5);
    expect(strictReport.simulatedReadinessScore).toBe(720);

    const repeatReport = buildMockExamReport({
      mode: "repeat_practice",
      status: "submitted",
      items: base,
    });
    expect(repeatReport.scoreCorrect).toBe(60);
    expect(repeatReport.weightedAccuracy).toBeNull();
    expect(repeatReport.simulatedReadinessScore).toBeNull();
    expect(repeatReport.disclaimer).toBe(READINESS_DISCLAIMER);
  });

  it("flags Stale strictly on >14 days, weighted R(t) < 0.80, or superseded blueprint_version", () => {
    const finalizedAt = new Date("2026-12-01T12:00:00Z");
    const exact14d = new Date("2026-12-15T12:00:00Z");
    const over14d = new Date("2026-12-15T12:00:01Z");

    expect(
      computeReadinessStaleness({
        now: exact14d,
        lastStrictFinalizedAt: finalizedAt,
        lastStrictBlueprintVersion: "1.2",
        activeBlueprintVersion: "1.2",
        weightedRetention: 0.8,
      }),
    ).toEqual({ isStale: false, reasons: [], badgeLabel: null });

    const aged = computeReadinessStaleness({
      now: over14d,
      lastStrictFinalizedAt: finalizedAt,
      lastStrictBlueprintVersion: "1.2",
      activeBlueprintVersion: "1.2",
      weightedRetention: 0.85,
    });
    expect(aged.isStale).toBe(true);
    expect(aged.reasons).toEqual(["older_than_14_days"]);
    expect(aged.badgeLabel).toBe("Stale");

    const decayed = computeReadinessStaleness({
      now: exact14d,
      lastStrictFinalizedAt: finalizedAt,
      lastStrictBlueprintVersion: "1.2",
      activeBlueprintVersion: "1.2",
      weightedRetention: 0.799,
    });
    expect(decayed.isStale).toBe(true);
    expect(decayed.reasons).toEqual(["retention_below_0_80"]);
    expect(decayed.badgeLabel).toBe("Stale");

    const unreviewedRetention = computeReadinessStaleness({
      now: exact14d,
      lastStrictFinalizedAt: finalizedAt,
      lastStrictBlueprintVersion: "1.2",
      activeBlueprintVersion: "1.2",
      weightedRetention: null,
    });
    expect(unreviewedRetention).toEqual({ isStale: false, reasons: [], badgeLabel: null });

    const superseded = computeReadinessStaleness({
      now: exact14d,
      lastStrictFinalizedAt: finalizedAt,
      lastStrictBlueprintVersion: "1.1",
      activeBlueprintVersion: "1.2",
      weightedRetention: 0.92,
    });
    expect(superseded.isStale).toBe(true);
    expect(superseded.reasons).toEqual(["blueprint_superseded"]);
    expect(superseded.badgeLabel).toBe("Stale (CCAR-F v1.1)");
  });

  it("tracks Unverified → 4 of 6 → All 6 coverage progression, trend, and excludes Repeat Practice Mocks entirely", () => {
    const now = new Date("2026-12-10T12:00:00Z");

    const empty = computeReadinessSnapshot({
      sittings: [],
      now,
      activeBlueprintVersion: ACTIVE_BLUEPRINT_VERSION,
      weightedRetention: null,
    });
    expect(empty.coverage.state).toBe("unverified");
    expect(empty.latestScore).toBeNull();
    expect(empty.disclaimer).toBe(READINESS_DISCLAIMER);

    const sitting1Items = Array.from({ length: 60 }, (_, i) => `item-mock-s1-${i + 1}`);
    const sitting2Items = Array.from({ length: 60 }, (_, i) => `item-mock-s2-${i + 1}`);

    const afterOne = computeReadinessSnapshot({
      sittings: [
        {
          sessionId: "sess-1",
          mode: "strict",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          itemIds: sitting1Items,
          simulatedReadinessScore: 680,
          weightedAccuracy: 0.7,
          finalizedAt: new Date("2026-12-05T12:00:00Z"),
        },
        {
          sessionId: "sess-repeat",
          mode: "repeat_practice",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S4", "S6"],
          itemIds: sitting1Items,
          simulatedReadinessScore: 990, // even if corrupted input passed, must be ignored!
          weightedAccuracy: 0.99,
          finalizedAt: new Date("2026-12-09T12:00:00Z"),
        },
      ],
      now,
      activeBlueprintVersion: "1.2",
      weightedRetention: 0.88,
    });
    expect(afterOne.coverage.state).toBe("partial");
    expect(afterOne.coverage.label).toBe("4 of 6 Exam Scenarios tested");
    expect(afterOne.latestScore).toBe(680);
    expect(afterOne.trend).toBeNull();
    expect(afterOne.history).toHaveLength(1);

    const afterTwo = computeReadinessSnapshot({
      sittings: [
        {
          sessionId: "sess-1",
          mode: "strict",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          itemIds: sitting1Items,
          simulatedReadinessScore: 680,
          weightedAccuracy: 0.7,
          finalizedAt: new Date("2026-12-05T12:00:00Z"),
        },
        {
          sessionId: "sess-2",
          mode: "strict",
          blueprintVersion: "1.2",
          sampledScenarios: ["S3", "S4", "S5", "S6"],
          itemIds: sitting2Items,
          simulatedReadinessScore: 760,
          weightedAccuracy: 0.785,
          finalizedAt: new Date("2026-12-08T12:00:00Z"),
        },
        {
          sessionId: "sess-3-repeat",
          mode: "repeat_practice",
          blueprintVersion: "1.2",
          sampledScenarios: ["S1", "S2", "S3", "S5"],
          itemIds: sitting1Items,
          simulatedReadinessScore: null,
          weightedAccuracy: null,
          finalizedAt: new Date("2026-12-10T10:00:00Z"),
        },
      ],
      now,
      activeBlueprintVersion: "1.2",
      weightedRetention: 0.88,
    });
    expect(afterTwo.coverage.state).toBe("verified");
    expect(afterTwo.coverage.label).toBe("All 6 Exam Scenarios verified (120 unseen items)");
    expect(afterTwo.latestScore).toBe(760);
    expect(afterTwo.trend).toEqual({ previousScore: 680, delta: 80, direction: "up" });
    expect(afterTwo.history).toHaveLength(2);
    expect(afterTwo.staleness.isStale).toBe(false);
  });

  it("computes blueprint-weighted average retention R(t) across tested domains", () => {
    const r = computeDomainWeightedRetention(
      EXAM_DOMAIN_IDS.map((examDomain) => ({
        examDomain,
        retrievability: examDomain === "D1" ? 0.5 : 1.0,
      })),
    );
    // 0.27*0.5 + 0.73*1.0 = 0.865
    expect(r).toBeCloseTo(0.865, 5);
  });
});
