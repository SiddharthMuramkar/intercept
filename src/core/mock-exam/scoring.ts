import {
  EXAM_DOMAIN_IDS,
  EXAM_DOMAINS,
  type ExamDomainId,
  type ExamScenarioId,
  type MockSessionStatus,
  type MockSittingMode,
  READINESS_ANCHOR_ACCURACY,
  READINESS_ANCHOR_SCORE,
  READINESS_DISCLAIMER,
  READINESS_SCORE_MAX,
  READINESS_SCORE_MIN,
  STALENESS_MAX_AGE_MS,
  STALENESS_MIN_RETRIEVABILITY,
} from "./constants";

export interface DomainScoreBucket {
  readonly domain: ExamDomainId;
  readonly correct: number;
  readonly answered: number;
  readonly total: number;
  readonly accuracy: number;
}

export interface ScenarioScoreBucket {
  readonly scenarioId: ExamScenarioId;
  readonly correct: number;
  readonly answered: number;
  readonly total: number;
  readonly accuracy: number;
}

export interface MockItemOutcomeInput {
  readonly position: number;
  readonly itemId: string;
  readonly scenarioId: ExamScenarioId;
  readonly examDomain: ExamDomainId;
  readonly selectedDisplay: "A" | "B" | "C" | "D" | null;
  readonly flagged: boolean;
  readonly isCorrect: boolean;
}

export interface MockExamReportSummary {
  readonly mode: MockSittingMode;
  readonly status: Exclude<MockSessionStatus, "in_progress">;
  readonly scoreCorrect: number;
  readonly scoreTotal: number;
  readonly answeredCount: number;
  readonly unansweredCount: number;
  /** Number of answered items eligible for FSRS-7 Learner Memory updates. */
  readonly memoryReviewCount: number;
  readonly domainBreakdown: Readonly<Record<ExamDomainId, DomainScoreBucket>>;
  readonly scenarioBreakdown: readonly ScenarioScoreBucket[];
  /** Null strictly for Repeat Practice Mocks. */
  readonly weightedAccuracy: number | null;
  /** Null strictly for Repeat Practice Mocks. */
  readonly simulatedReadinessScore: number | null;
  readonly disclaimer: typeof READINESS_DISCLAIMER;
}

export type StaleReason = "older_than_14_days" | "retention_below_0_80" | "blueprint_superseded";

export interface ReadinessStaleness {
  readonly isStale: boolean;
  readonly reasons: readonly StaleReason[];
  readonly badgeLabel: string | null;
}

export type ReadinessCoverage =
  | { readonly state: "unverified"; readonly label: "Unverified — take a Strict Mock Exam" }
  | { readonly state: "partial"; readonly label: string }
  | {
      readonly state: "verified";
      readonly label: "All 6 Exam Scenarios verified (120 unseen items)";
    };

export interface ReadinessTrend {
  readonly previousScore: number;
  readonly delta: number;
  readonly direction: "up" | "down" | "flat";
}

export interface FinalizedMockSittingSummary {
  readonly sessionId: string;
  readonly mode: MockSittingMode;
  readonly blueprintVersion: string;
  readonly sampledScenarios: readonly ExamScenarioId[];
  readonly itemIds: readonly string[];
  readonly simulatedReadinessScore: number | null;
  readonly weightedAccuracy: number | null;
  readonly finalizedAt: Date;
}

export interface ReadinessHistoryPoint {
  readonly sessionId: string;
  readonly sittingNumber: number;
  readonly score: number;
  readonly weightedAccuracy: number | null;
  readonly blueprintVersion: string;
  readonly finalizedAt: string;
}

export interface ReadinessSnapshot {
  readonly coverage: ReadinessCoverage;
  readonly testedScenarioIds: readonly ExamScenarioId[];
  readonly uniqueStrictItemCount: number;
  readonly latestStrictSessionId: string | null;
  readonly latestScore: number | null;
  readonly latestStrictFinalizedAt: string | null;
  readonly blueprintVersion: string | null;
  readonly trend: ReadinessTrend | null;
  readonly history: readonly ReadinessHistoryPoint[];
  readonly weightedRetention: number | null;
  readonly staleness: ReadinessStaleness;
  readonly disclaimer: typeof READINESS_DISCLAIMER;
}

/**
 * Piecewise-linear 100–1,000 Simulated Readiness Score (ADR-0008):
 * - 0.00 <= p <= 0.75: Math.round(100 + (620 / 0.75) * p)   (75% -> 720)
 * - 0.75 <  p <= 1.00: Math.round(720 + (280 / 0.25) * (p - 0.75))  (100% -> 1,000)
 */
export function computeSimulatedReadinessScore(weightedAccuracy: number): number {
  if (!Number.isFinite(weightedAccuracy) || weightedAccuracy < 0 || weightedAccuracy > 1) {
    throw new RangeError(
      `Weighted accuracy must be finite within [0, 1], received ${weightedAccuracy}.`,
    );
  }
  const lowerSpan = READINESS_ANCHOR_SCORE - READINESS_SCORE_MIN;
  const upperSpan = READINESS_SCORE_MAX - READINESS_ANCHOR_SCORE;
  if (weightedAccuracy <= READINESS_ANCHOR_ACCURACY) {
    return Math.round(
      READINESS_SCORE_MIN + (lowerSpan / READINESS_ANCHOR_ACCURACY) * weightedAccuracy,
    );
  }
  return Math.round(
    READINESS_ANCHOR_SCORE +
      (upperSpan / (1 - READINESS_ANCHOR_ACCURACY)) *
        (weightedAccuracy - READINESS_ANCHOR_ACCURACY),
  );
}

/** Computes blueprint-weighted accuracy using CCAR-F v1.2 Exam Domain weights. */
export function computeWeightedAccuracy(
  domainBreakdown: Readonly<Record<ExamDomainId, DomainScoreBucket>>,
): number {
  let weightSum = 0;
  let weightedCorrect = 0;
  for (const domain of EXAM_DOMAIN_IDS) {
    const bucket = domainBreakdown[domain];
    if (bucket.total > 0) {
      const weight = EXAM_DOMAINS[domain].weightFraction;
      weightSum += weight;
      weightedCorrect += weight * (bucket.correct / bucket.total);
    }
  }
  if (weightSum === 0) return 0;
  return weightedCorrect / weightSum;
}

/**
 * Builds the terminal Mock Exam report summary.
 * - Unanswered items (`selectedDisplay === null`) score 0 and stay in the denominator.
 * - Repeat Practice Mocks strictly keep `weightedAccuracy: null` and `simulatedReadinessScore: null`.
 */
export function buildMockExamReport(input: {
  mode: MockSittingMode;
  status: Exclude<MockSessionStatus, "in_progress">;
  items: readonly MockItemOutcomeInput[];
}): MockExamReportSummary {
  const domainAcc: Record<ExamDomainId, { correct: number; answered: number; total: number }> = {
    D1: { correct: 0, answered: 0, total: 0 },
    D2: { correct: 0, answered: 0, total: 0 },
    D3: { correct: 0, answered: 0, total: 0 },
    D4: { correct: 0, answered: 0, total: 0 },
    D5: { correct: 0, answered: 0, total: 0 },
  };
  const scenarioAcc = new Map<
    ExamScenarioId,
    { correct: number; answered: number; total: number }
  >();

  let scoreCorrect = 0;
  let answeredCount = 0;

  for (const item of input.items) {
    const answered = item.selectedDisplay !== null;
    const correct = answered && item.isCorrect;

    if (answered) answeredCount += 1;
    if (correct) scoreCorrect += 1;

    const dBucket = domainAcc[item.examDomain];
    dBucket.total += 1;
    if (answered) dBucket.answered += 1;
    if (correct) dBucket.correct += 1;

    const sBucket = scenarioAcc.get(item.scenarioId) ?? { correct: 0, answered: 0, total: 0 };
    sBucket.total += 1;
    if (answered) sBucket.answered += 1;
    if (correct) sBucket.correct += 1;
    scenarioAcc.set(item.scenarioId, sBucket);
  }

  const domainBreakdown = Object.fromEntries(
    EXAM_DOMAIN_IDS.map((domain) => {
      const b = domainAcc[domain];
      return [
        domain,
        {
          domain,
          correct: b.correct,
          answered: b.answered,
          total: b.total,
          accuracy: b.total > 0 ? b.correct / b.total : 0,
        },
      ];
    }),
  ) as Record<ExamDomainId, DomainScoreBucket>;

  const scenarioBreakdown: ScenarioScoreBucket[] = [...scenarioAcc.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scenarioId, b]) => ({
      scenarioId,
      correct: b.correct,
      answered: b.answered,
      total: b.total,
      accuracy: b.total > 0 ? b.correct / b.total : 0,
    }));

  const weightedAccuracy =
    input.mode === "strict" ? computeWeightedAccuracy(domainBreakdown) : null;
  const simulatedReadinessScore =
    weightedAccuracy !== null ? computeSimulatedReadinessScore(weightedAccuracy) : null;

  return {
    mode: input.mode,
    status: input.status,
    scoreCorrect,
    scoreTotal: input.items.length,
    answeredCount,
    unansweredCount: input.items.length - answeredCount,
    memoryReviewCount: answeredCount,
    domainBreakdown,
    scenarioBreakdown,
    weightedAccuracy,
    simulatedReadinessScore,
    disclaimer: READINESS_DISCLAIMER,
  };
}

/**
 * Evaluates all three ADR-0008 / ADR-0009 Staleness triggers:
 * 1) `now - lastStrictFinalizedAt > 14 days` (exact 14d is NOT stale)
 * 2) `weightedRetention < 0.80` (exact 0.80 is NOT stale)
 * 3) `lastStrictBlueprintVersion !== activeBlueprintVersion`
 */
export function computeReadinessStaleness(input: {
  now: Date;
  lastStrictFinalizedAt: Date;
  lastStrictBlueprintVersion: string;
  activeBlueprintVersion: string;
  weightedRetention: number | null;
}): ReadinessStaleness {
  const reasons: StaleReason[] = [];

  if (input.now.getTime() - input.lastStrictFinalizedAt.getTime() > STALENESS_MAX_AGE_MS) {
    reasons.push("older_than_14_days");
  }
  if (
    input.weightedRetention !== null &&
    (!Number.isFinite(input.weightedRetention) ||
      input.weightedRetention < STALENESS_MIN_RETRIEVABILITY)
  ) {
    reasons.push("retention_below_0_80");
  }
  if (input.lastStrictBlueprintVersion !== input.activeBlueprintVersion) {
    reasons.push("blueprint_superseded");
  }

  const isStale = reasons.length > 0;
  const badgeLabel = !isStale
    ? null
    : reasons.includes("blueprint_superseded")
      ? `Stale (CCAR-F v${input.lastStrictBlueprintVersion})`
      : "Stale";

  return { isStale, reasons, badgeLabel };
}

/** Computes blueprint-weighted average FSRS-7 retrievability R(t) across tested domains. */
export function computeDomainWeightedRetention(
  concepts: readonly { readonly examDomain: ExamDomainId; readonly retrievability: number }[],
): number | null {
  if (concepts.length === 0) return null;

  const byDomain = new Map<ExamDomainId, { sum: number; count: number }>();
  for (const c of concepts) {
    const entry = byDomain.get(c.examDomain) ?? { sum: 0, count: 0 };
    entry.sum += c.retrievability;
    entry.count += 1;
    byDomain.set(c.examDomain, entry);
  }

  let weightSum = 0;
  let weightedSum = 0;
  for (const domain of EXAM_DOMAIN_IDS) {
    const entry = byDomain.get(domain);
    if (entry && entry.count > 0) {
      const weight = EXAM_DOMAINS[domain].weightFraction;
      weightSum += weight;
      weightedSum += weight * (entry.sum / entry.count);
    }
  }
  return weightSum > 0 ? weightedSum / weightSum : null;
}

/**
 * Computes the Learner's Simulated Readiness Snapshot strictly from finalized Strict Mock Exams.
 * Repeat Practice Mocks are ignored even if passed in.
 */
export function computeReadinessSnapshot(input: {
  sittings: readonly FinalizedMockSittingSummary[];
  now: Date;
  activeBlueprintVersion: string;
  weightedRetention: number | null;
}): ReadinessSnapshot {
  const strictSittings = input.sittings
    .filter(
      (s): s is FinalizedMockSittingSummary & { simulatedReadinessScore: number } =>
        s.mode === "strict" && s.simulatedReadinessScore !== null,
    )
    .sort((a, b) => {
      const diff = a.finalizedAt.getTime() - b.finalizedAt.getTime();
      return diff !== 0 ? diff : a.sessionId.localeCompare(b.sessionId);
    });

  if (strictSittings.length === 0) {
    return {
      coverage: { state: "unverified", label: "Unverified — take a Strict Mock Exam" },
      testedScenarioIds: [],
      uniqueStrictItemCount: 0,
      latestStrictSessionId: null,
      latestScore: null,
      latestStrictFinalizedAt: null,
      blueprintVersion: null,
      trend: null,
      history: [],
      weightedRetention: null,
      staleness: { isStale: false, reasons: [], badgeLabel: null },
      disclaimer: READINESS_DISCLAIMER,
    };
  }

  const latest = strictSittings[strictSittings.length - 1];
  if (!latest) {
    throw new Error("Expected at least one strict sitting.");
  }

  const sameBlueprint = strictSittings.filter(
    (s) => s.blueprintVersion === latest.blueprintVersion,
  );
  const testedScenarios = new Set<ExamScenarioId>();
  const uniqueItems = new Set<string>();
  for (const sitting of sameBlueprint) {
    for (const sId of sitting.sampledScenarios) testedScenarios.add(sId);
    for (const itemId of sitting.itemIds) uniqueItems.add(itemId);
  }

  const testedScenarioIds = [...testedScenarios].sort();
  const coverage: ReadinessCoverage =
    testedScenarioIds.length >= 6 && uniqueItems.size >= 120
      ? { state: "verified", label: "All 6 Exam Scenarios verified (120 unseen items)" }
      : {
          state: "partial",
          label: `${testedScenarioIds.length} of 6 Exam Scenarios tested`,
        };

  let trend: ReadinessTrend | null = null;
  if (sameBlueprint.length >= 2) {
    const previous = sameBlueprint[sameBlueprint.length - 2];
    if (previous) {
      const delta = latest.simulatedReadinessScore - previous.simulatedReadinessScore;
      trend = {
        previousScore: previous.simulatedReadinessScore,
        delta,
        direction: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
      };
    }
  }

  const history: ReadinessHistoryPoint[] = strictSittings.map((s, idx) => ({
    sessionId: s.sessionId,
    sittingNumber: idx + 1,
    score: s.simulatedReadinessScore,
    weightedAccuracy: s.weightedAccuracy,
    blueprintVersion: s.blueprintVersion,
    finalizedAt: s.finalizedAt.toISOString(),
  }));

  const staleness = computeReadinessStaleness({
    now: input.now,
    lastStrictFinalizedAt: latest.finalizedAt,
    lastStrictBlueprintVersion: latest.blueprintVersion,
    activeBlueprintVersion: input.activeBlueprintVersion,
    weightedRetention: input.weightedRetention,
  });

  return {
    coverage,
    testedScenarioIds,
    uniqueStrictItemCount: uniqueItems.size,
    latestStrictSessionId: latest.sessionId,
    latestScore: latest.simulatedReadinessScore,
    latestStrictFinalizedAt: latest.finalizedAt.toISOString(),
    blueprintVersion: latest.blueprintVersion,
    trend,
    history,
    weightedRetention: input.weightedRetention,
    staleness,
    disclaimer: READINESS_DISCLAIMER,
  };
}
