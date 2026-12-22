import { and, asc, eq, gt, inArray, ne } from "drizzle-orm";
import { retrievability } from "@/core/memory/fsrs-review";
import {
  ACTIVE_BLUEPRINT_VERSION,
  computeDomainWeightedRetention,
  computeReadinessSnapshot,
  type ExamDomainId,
  type ExamScenarioId,
  type MockSittingMode,
} from "@/core/mock-exam";
import type { ReadinessSnapshot } from "@/core/mock-exam/scoring";
import type { AppDb } from "@/db/client";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  assessmentItems,
  concepts,
  learnerConceptState,
  mockExamItems,
  mockExamSessions,
} from "@/db/schema";

const DOMAIN_BY_NUMBER: Readonly<Record<number, ExamDomainId>> = {
  1: "D1",
  2: "D2",
  3: "D3",
  4: "D4",
  5: "D5",
};

export interface WeakestReadinessAreas {
  readonly weakestDomain: ExamDomainId | null;
  readonly weakestScenario: ExamScenarioId | null;
}

/**
 * Computes blueprint-weighted average FSRS-7 retrievability R(t) across Concepts
 * tested in completed Strict Mock Exam sitting(s) only.
 * Returns null when none of those tested Concepts have been reviewed yet.
 */
async function computeTestedConceptsWeightedRetentionTx(
  tx: AppTransaction,
  learnerId: string,
  testedConceptIds: readonly string[],
  now: Date,
): Promise<number | null> {
  if (testedConceptIds.length === 0) return null;

  const rows = await tx
    .select({
      examDomain: concepts.examDomain,
      reps: learnerConceptState.reps,
      stability: learnerConceptState.stability,
      stabilityFast: learnerConceptState.stabilityFast,
      difficulty: learnerConceptState.difficulty,
      lastReviewAt: learnerConceptState.lastReviewAt,
    })
    .from(learnerConceptState)
    .innerJoin(concepts, eq(concepts.conceptId, learnerConceptState.conceptId))
    .where(
      and(
        eq(learnerConceptState.learnerId, learnerId),
        inArray(learnerConceptState.conceptId, testedConceptIds),
        gt(learnerConceptState.reps, 0),
      ),
    );

  if (rows.length === 0) return null;

  const entries = await Promise.all(
    rows.map(async (row) => {
      const domain = DOMAIN_BY_NUMBER[row.examDomain];
      if (!domain) return null;
      const r = await retrievability(
        {
          reps: row.reps,
          stability: row.stability,
          stabilityFast: row.stabilityFast,
          difficulty: row.difficulty,
          lastReviewAt: row.lastReviewAt,
        },
        now,
      );
      return { examDomain: domain, retrievability: r };
    }),
  );

  return computeDomainWeightedRetention(
    entries.filter((e): e is { examDomain: ExamDomainId; retrievability: number } => e !== null),
  );
}

function extractWeakestAreas(reportSummary: unknown): WeakestReadinessAreas {
  if (!reportSummary || typeof reportSummary !== "object") {
    return { weakestDomain: null, weakestScenario: null };
  }
  const summary = reportSummary as {
    domainBreakdown?: Record<string, { domain?: string; total?: number; accuracy?: number }>;
    scenarioBreakdown?: Array<{ scenarioId?: string; total?: number; accuracy?: number }>;
  };

  let weakestDomain: ExamDomainId | null = null;
  let weakestDomainAcc = Number.POSITIVE_INFINITY;
  if (summary.domainBreakdown && typeof summary.domainBreakdown === "object") {
    for (const key of Object.keys(summary.domainBreakdown).sort()) {
      const bucket = summary.domainBreakdown[key];
      if (
        bucket &&
        typeof bucket.total === "number" &&
        bucket.total > 0 &&
        typeof bucket.accuracy === "number" &&
        bucket.accuracy < weakestDomainAcc
      ) {
        weakestDomainAcc = bucket.accuracy;
        weakestDomain = (bucket.domain ?? key) as ExamDomainId;
      }
    }
  }

  let weakestScenario: ExamScenarioId | null = null;
  let weakestScenarioAcc = Number.POSITIVE_INFINITY;
  if (Array.isArray(summary.scenarioBreakdown)) {
    const sorted = [...summary.scenarioBreakdown].sort((a, b) =>
      String(a.scenarioId ?? "").localeCompare(String(b.scenarioId ?? "")),
    );
    for (const bucket of sorted) {
      if (
        bucket &&
        typeof bucket.total === "number" &&
        bucket.total > 0 &&
        typeof bucket.accuracy === "number" &&
        bucket.accuracy < weakestScenarioAcc &&
        typeof bucket.scenarioId === "string"
      ) {
        weakestScenarioAcc = bucket.accuracy;
        weakestScenario = bucket.scenarioId as ExamScenarioId;
      }
    }
  }

  return { weakestDomain, weakestScenario };
}

export async function loadReadinessSnapshotTx(
  tx: AppTransaction,
  learnerId: string,
  now: Date,
): Promise<ReadinessSnapshot> {
  const { snapshot } = await loadReadinessContextTx(tx, learnerId, now);
  return snapshot;
}

export async function loadReadinessContextTx(
  tx: AppTransaction,
  learnerId: string,
  now: Date,
): Promise<{
  readonly snapshot: ReadinessSnapshot;
  readonly weakestDomain: ExamDomainId | null;
  readonly weakestScenario: ExamScenarioId | null;
}> {
  const finalizedSessions = await tx
    .select()
    .from(mockExamSessions)
    .where(
      and(eq(mockExamSessions.learnerId, learnerId), ne(mockExamSessions.status, "in_progress")),
    )
    .orderBy(asc(mockExamSessions.finalizedAt));

  const strictSessions = finalizedSessions.filter((s) => s.mode === "strict");
  const strictIds = strictSessions.map((s) => s.mockSessionId);

  const itemsBySession = new Map<string, string[]>();
  const testedConceptIdsSet = new Set<string>();
  if (strictIds.length > 0) {
    const itemRows = await tx
      .select({
        mockSessionId: mockExamItems.mockSessionId,
        itemId: mockExamItems.itemId,
        primaryConceptId: assessmentItems.primaryConceptId,
      })
      .from(mockExamItems)
      .innerJoin(assessmentItems, eq(assessmentItems.itemId, mockExamItems.itemId))
      .where(
        and(
          eq(mockExamItems.learnerId, learnerId),
          inArray(mockExamItems.mockSessionId, strictIds),
        ),
      );
    for (const row of itemRows) {
      const arr = itemsBySession.get(row.mockSessionId) ?? [];
      arr.push(row.itemId);
      itemsBySession.set(row.mockSessionId, arr);
      testedConceptIdsSet.add(row.primaryConceptId);
    }
  }

  const weightedRetention =
    strictIds.length > 0
      ? await computeTestedConceptsWeightedRetentionTx(tx, learnerId, [...testedConceptIdsSet], now)
      : null;

  const snapshot = computeReadinessSnapshot({
    sittings: finalizedSessions.map((s) => ({
      sessionId: s.mockSessionId,
      mode: s.mode as MockSittingMode,
      blueprintVersion: s.blueprintVersion,
      sampledScenarios: s.sampledScenarios as ExamScenarioId[],
      itemIds: itemsBySession.get(s.mockSessionId) ?? [],
      simulatedReadinessScore: s.simulatedReadinessScore,
      weightedAccuracy: s.weightedAccuracy,
      finalizedAt: s.finalizedAt ?? s.startedAt,
    })),
    now,
    activeBlueprintVersion: ACTIVE_BLUEPRINT_VERSION,
    weightedRetention,
  });

  const latestStrict =
    snapshot.latestStrictSessionId !== null
      ? strictSessions.find((s) => s.mockSessionId === snapshot.latestStrictSessionId)
      : undefined;
  const weakest = extractWeakestAreas(latestStrict?.reportSummary);

  return {
    snapshot,
    weakestDomain: weakest.weakestDomain,
    weakestScenario: weakest.weakestScenario,
  };
}

export async function loadLearnerReadinessSnapshot(
  db: AppDb,
  learnerId: string,
  now: Date,
): Promise<ReadinessSnapshot> {
  return withLearnerTx(db, learnerId, (tx) => loadReadinessSnapshotTx(tx, learnerId, now));
}
