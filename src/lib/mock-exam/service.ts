import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { gradeAnswer } from "@/core/assessment/grading";
import {
  authoredLetterAt,
  displayLetterOf,
  isOptionLetter,
  isOptionOrder,
  type OptionOrder,
} from "@/core/assessment/option-order";
import {
  type ConceptMemory,
  newConceptMemory,
  retrievability,
  reviewConcept,
} from "@/core/memory/fsrs-review";
import {
  applyMisconceptionObservation,
  type MisconceptionObservation,
  type MisconceptionRecord,
  type MisconceptionStatus,
  type StreakEntry,
} from "@/core/memory/misconception-machine";
import { mapObjectiveRating } from "@/core/memory/rating";
import {
  ACTIVE_BLUEPRINT_VERSION,
  assembleMockExam,
  buildMockExamReport,
  computeDomainWeightedRetention,
  computeReadinessSnapshot,
  type ExamDomainId,
  type ExamScenarioId,
  MOCK_EXAM_DURATION_MINUTES,
  MOCK_EXAM_DURATION_MS,
  MOCK_EXAM_ITEM_COUNT,
  type MockBlockId,
  type MockPoolItemDescriptor,
  type MockSessionStatus,
  type MockSittingMode,
} from "@/core/mock-exam";
import type { MockExamReportSummary, ReadinessSnapshot } from "@/core/mock-exam/scoring";
import type { Clock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  concepts,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  mockExamItems,
  mockExamSessions,
} from "@/db/schema";
import type { AssessmentCatalog } from "@/lib/assessment/catalog";
import type { DisplayLetter } from "@/lib/assessment/views";
import type {
  FinalizedMockSessionView,
  InProgressMockSessionView,
  MockDebriefItemView,
  MockExamItemView,
  MockExamOverviewView,
  MockSessionHistoryEntry,
  MockSessionView,
} from "./views";

export type MockExamErrorCode =
  | "insufficient_mock_bank"
  | "repeat_confirmation_required"
  | "session_not_found"
  | "session_not_active"
  | "session_expired"
  | "item_not_found"
  | "item_not_delivered"
  | "invalid_position"
  | "invalid_answer";

export class MockExamError extends Error {
  constructor(
    readonly code: MockExamErrorCode,
    message: string,
    readonly details?: Readonly<Record<string, unknown>>,
  ) {
    super(message);
    this.name = "MockExamError";
  }
}

export interface MockExamServiceDeps {
  readonly db: AppDb;
  readonly clock: Clock;
  readonly catalog: AssessmentCatalog;
  readonly newSeed?: () => string;
  readonly rng?: () => number;
}

const MS_PER_HOUR = 3_600_000;
const DOMAIN_BY_NUMBER: Readonly<Record<number, ExamDomainId>> = {
  1: "D1",
  2: "D2",
  3: "D3",
  4: "D4",
  5: "D5",
};

async function lockLearnerAssessment(tx: AppTransaction, learnerId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`assessment:${learnerId}`}, 0))`,
  );
}

function memoryFromRow(row: typeof learnerConceptState.$inferSelect): ConceptMemory {
  return {
    fsrsState: row.fsrsState,
    stability: row.stability,
    stabilityFast: row.stabilityFast,
    difficulty: row.difficulty,
    reps: row.reps,
    lapses: row.lapses,
    scheduledDays: row.scheduledDays,
    learningStep: row.learningStep,
    dueAt: row.dueAt,
    lastReviewAt: row.lastReviewAt,
    accuracyEma: row.accuracyEma,
    transferCount: row.transferCount,
  };
}

function recordFromRow(row: typeof learnerMisconceptions.$inferSelect): MisconceptionRecord {
  return {
    status: row.status as MisconceptionStatus,
    evidenceSource: row.evidenceSource as MisconceptionRecord["evidenceSource"],
    observationCount: row.observationCount,
    streak: Array.isArray(row.streak) ? (row.streak as StreakEntry[]) : [],
    remediatedAt: row.remediatedAt?.toISOString() ?? null,
  };
}

function buildPoolDescriptors(
  catalog: AssessmentCatalog,
  exposures: readonly (typeof learnerItemExposure.$inferSelect)[],
  priorItems: readonly { itemId: string; optionOrder: unknown }[],
): MockPoolItemDescriptor[] {
  const exposureByItem = new Map<string, { lastExposedAt: Date; everMissed: boolean }>();
  for (const exp of exposures) {
    const prev = exposureByItem.get(exp.itemId);
    const lastExposedAt =
      prev && prev.lastExposedAt > exp.deliveredAt ? prev.lastExposedAt : exp.deliveredAt;
    const everMissed = (prev?.everMissed ?? false) || exp.isCorrect === false;
    exposureByItem.set(exp.itemId, { lastExposedAt, everMissed });
  }

  const previousOrderByItem = new Map<string, OptionOrder>();
  for (const row of priorItems) {
    if (!previousOrderByItem.has(row.itemId) && isOptionOrder(row.optionOrder)) {
      previousOrderByItem.set(row.itemId, row.optionOrder);
    }
  }

  const descriptors: MockPoolItemDescriptor[] = [];
  for (const item of catalog.getMockItems()) {
    const key = catalog.getKey(item.itemId);
    if (!key || !item.mockBlock) continue;
    const exp = exposureByItem.get(item.itemId);
    descriptors.push({
      itemId: item.itemId,
      pool: "mock",
      scenarioId: item.scenarioId,
      mockBlock: item.mockBlock as MockBlockId,
      examDomain: key.examDomain,
      lastExposedAt: exp?.lastExposedAt ?? null,
      everMissed: exp?.everMissed ?? false,
      previousOptionOrder: previousOrderByItem.get(item.itemId),
    });
  }
  return descriptors;
}

async function computeLearnerWeightedRetention(
  tx: AppTransaction,
  learnerId: string,
  now: Date,
): Promise<number | null> {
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
    .where(eq(learnerConceptState.learnerId, learnerId));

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

async function loadReadinessSnapshotTx(
  tx: AppTransaction,
  learnerId: string,
  now: Date,
): Promise<ReadinessSnapshot> {
  const finalizedSessions = await tx
    .select()
    .from(mockExamSessions)
    .where(
      and(eq(mockExamSessions.learnerId, learnerId), ne(mockExamSessions.status, "in_progress")),
    )
    .orderBy(asc(mockExamSessions.finalizedAt));

  const strictIds = finalizedSessions
    .filter((s) => s.mode === "strict")
    .map((s) => s.mockSessionId);

  const itemsBySession = new Map<string, string[]>();
  if (strictIds.length > 0) {
    const itemRows = await tx
      .select({
        mockSessionId: mockExamItems.mockSessionId,
        itemId: mockExamItems.itemId,
      })
      .from(mockExamItems)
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
    }
  }

  const weightedRetention =
    strictIds.length > 0 ? await computeLearnerWeightedRetention(tx, learnerId, now) : null;

  return computeReadinessSnapshot({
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
}

async function inProgressViewTx(
  tx: AppTransaction,
  session: typeof mockExamSessions.$inferSelect,
  now: Date,
): Promise<InProgressMockSessionView> {
  const rows = await tx
    .select({
      position: mockExamItems.position,
      deliveredAt: mockExamItems.deliveredAt,
      selectedDisplay: mockExamItems.selectedDisplay,
      flagged: mockExamItems.flagged,
    })
    .from(mockExamItems)
    .where(eq(mockExamItems.mockSessionId, session.mockSessionId))
    .orderBy(asc(mockExamItems.position));

  const slots = rows.map((row) => ({
    position: row.position,
    delivered: row.deliveredAt !== null,
    answered: row.selectedDisplay !== null,
    flagged: row.flagged,
  }));

  return {
    status: "in_progress",
    sessionId: session.mockSessionId,
    mode: session.mode as MockSittingMode,
    blueprintVersion: session.blueprintVersion,
    sampledScenarios: session.sampledScenarios as ExamScenarioId[],
    itemCount: session.itemCount,
    answeredCount: slots.filter((s) => s.answered).length,
    flaggedCount: slots.filter((s) => s.flagged).length,
    startedAt: session.startedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    serverNow: now.toISOString(),
    slots,
  };
}

/**
 * Finalizes an `in_progress` Mock Exam session inside the caller's transaction.
 * - Unanswered items score `0` on the report and emit ZERO FSRS-7 `Again` penalties.
 * - Answered items update Layer 1 FSRS-7 state & Layer 2 Misconceptions via shared `#21` domain logic.
 * - Repeat Practice Mocks strictly persist NULL `simulated_readiness_score` & `weighted_accuracy`.
 */
async function finalizeMockSessionTx(
  tx: AppTransaction,
  catalog: AssessmentCatalog,
  session: typeof mockExamSessions.$inferSelect,
  targetStatus: Exclude<MockSessionStatus, "in_progress">,
  finalizedAt: Date,
): Promise<typeof mockExamSessions.$inferSelect> {
  const learnerId = session.learnerId;
  const sessionId = session.mockSessionId;

  const itemRows = await tx
    .select()
    .from(mockExamItems)
    .where(eq(mockExamItems.mockSessionId, sessionId))
    .orderBy(asc(mockExamItems.position));

  const answeredRows = itemRows.filter(
    (row): row is typeof row & { selectedDisplay: DisplayLetter } =>
      row.selectedDisplay !== null && isOptionLetter(row.selectedDisplay),
  );

  // Load Learner Memory ONLY if at least one item was answered.
  const conceptRows =
    answeredRows.length > 0
      ? await tx
          .select()
          .from(learnerConceptState)
          .where(eq(learnerConceptState.learnerId, learnerId))
      : [];
  const memories = new Map<string, ConceptMemory>(
    conceptRows.map((row) => [row.conceptId, memoryFromRow(row)] as const),
  );

  const misconceptionRows =
    answeredRows.length > 0
      ? await tx
          .select()
          .from(learnerMisconceptions)
          .where(eq(learnerMisconceptions.learnerId, learnerId))
      : [];
  const records = new Map<string, MisconceptionRecord>(
    misconceptionRows.map((row) => [row.code, recordFromRow(row)] as const),
  );

  // Prior answered exposures from OTHER attempts/sittings for anti-cramming / spaced-repeat ratings.
  const answeredItemIds = answeredRows.map((r) => r.itemId);
  const priorExposures =
    answeredItemIds.length > 0
      ? await tx
          .select({
            itemId: learnerItemExposure.itemId,
            answeredAt: learnerItemExposure.answeredAt,
          })
          .from(learnerItemExposure)
          .where(
            and(
              eq(learnerItemExposure.learnerId, learnerId),
              inArray(learnerItemExposure.itemId, answeredItemIds),
              isNotNull(learnerItemExposure.answeredAt),
              ne(learnerItemExposure.attemptId, sessionId),
            ),
          )
      : [];
  const lastAnsweredByItem = new Map<string, Date>();
  for (const exp of priorExposures) {
    const prev = lastAnsweredByItem.get(exp.itemId);
    if (exp.answeredAt && (!prev || exp.answeredAt > prev)) {
      lastAnsweredByItem.set(exp.itemId, exp.answeredAt);
    }
  }

  // Grade answered items first so trapped codes in the same sitting don't accrue remediation.
  const trappedCodes = new Set<string>();
  const gradedByItem = new Map<
    string,
    {
      isCorrect: boolean;
      chosenMisconceptionId: string | null;
      secondaryAgainConceptIds: readonly string[];
      key: NonNullable<ReturnType<AssessmentCatalog["getKey"]>>;
    }
  >();

  for (const row of answeredRows) {
    const key = catalog.getKey(row.itemId);
    const order = row.optionOrder;
    if (!key || !isOptionOrder(order)) {
      throw new Error(`Mock session ${sessionId} cannot grade item ${row.itemId}`);
    }
    const chosenAuthored = authoredLetterAt(order, row.selectedDisplay);
    const result = gradeAnswer({
      key,
      chosen: chosenAuthored,
      conceptOfMisconception: (code) => catalog.getMisconception(code)?.conceptId,
    });
    if (result.chosenMisconceptionId) {
      trappedCodes.add(result.chosenMisconceptionId);
    }
    gradedByItem.set(row.itemId, { ...result, key });
  }

  const changedConcepts = new Set<string>();
  const touchedCodes = new Set<string>();
  const reviewLogRows: (typeof conceptReviewLog.$inferInsert)[] = [];
  const eventRows: (typeof learnerMisconceptionEvents.$inferInsert)[] = [];

  const applyReview = async (
    conceptId: string,
    role: "primary" | "secondary",
    itemId: string,
    review: {
      rating: 1 | 2 | 3 | 4;
      isCorrect: boolean;
      isNovelTransfer: boolean;
      fastOnly: boolean;
    },
  ) => {
    const current = memories.get(conceptId) ?? newConceptMemory(finalizedAt);
    const outcome = await reviewConcept(current, {
      rating: review.rating,
      now: finalizedAt,
      isNovelTransfer: review.isNovelTransfer,
      fastOnly: review.fastOnly,
    });
    memories.set(conceptId, outcome.next);
    changedConcepts.add(conceptId);
    reviewLogRows.push({
      learnerId,
      conceptId,
      attemptId: sessionId,
      sourceItemId: itemId,
      sourcePool: "mock",
      role,
      rating: review.rating,
      isCorrect: review.isCorrect,
      fastOnly: outcome.fastOnlyApplied,
      elapsedDays: outcome.elapsedDays,
      stabilityBefore: current.stability,
      stabilityAfter: outcome.next.stability,
      stabilityFastBefore: current.stabilityFast,
      stabilityFastAfter: outcome.next.stabilityFast,
      dueAfter: outcome.next.dueAt,
      reviewedAt: finalizedAt,
    });
    return outcome;
  };

  for (const row of answeredRows) {
    const g = gradedByItem.get(row.itemId);
    if (!g) continue;

    const lastAt = lastAnsweredByItem.get(row.itemId);
    const decision = mapObjectiveRating({
      isCorrect: g.isCorrect,
      isFlagged: row.flagged,
      priorExposureHoursAgo: lastAt
        ? (finalizedAt.getTime() - lastAt.getTime()) / MS_PER_HOUR
        : null,
      context: "mock_exam",
      priorConceptReps: memories.get(g.key.primaryConceptId)?.reps ?? 0,
    });
    const rating = decision.rating as 1 | 2 | 3 | 4;
    const fastOnly = g.isCorrect && decision.sameItemWithin24h;

    const primaryOutcome = await applyReview(g.key.primaryConceptId, "primary", row.itemId, {
      rating,
      isCorrect: g.isCorrect,
      isNovelTransfer: decision.isNovelTransfer,
      fastOnly,
    });
    for (const secConceptId of g.secondaryAgainConceptIds) {
      await applyReview(secConceptId, "secondary", row.itemId, {
        rating: 1,
        isCorrect: false,
        isNovelTransfer: false,
        fastOnly: false,
      });
    }

    const codes = new Set(Object.values(g.key.distractorMisconceptions));
    for (const code of codes) {
      if (!code) continue;
      let observation: MisconceptionObservation | null;
      if (g.chosenMisconceptionId === code) {
        observation = { kind: "chose_trap", itemId: row.itemId, at: finalizedAt };
      } else if (trappedCodes.has(code)) {
        observation = null;
      } else if (g.isCorrect) {
        observation = {
          kind: "answered_correctly",
          itemId: row.itemId,
          at: finalizedAt,
          unassisted: true,
        };
      } else {
        observation = { kind: "answered_other_wrong", itemId: row.itemId, at: finalizedAt };
      }
      if (!observation) continue;

      const step = applyMisconceptionObservation(records.get(code) ?? null, observation, {
        allowSingleItemFallback: catalog.getMisconception(code)?.allowSingleItemFallback ?? false,
      });
      if (step.record) {
        records.set(code, step.record);
      }
      if (step.events.length > 0) {
        touchedCodes.add(code);
      }
      for (const event of step.events) {
        eventRows.push({
          learnerId,
          code,
          eventType: event.type,
          fromStatus: event.from,
          toStatus: event.to,
          evidenceSource: "assessment",
          itemId: event.itemId,
          attemptId: sessionId,
          occurredAt: finalizedAt,
        });
      }
    }

    await tx
      .update(mockExamItems)
      .set({
        isCorrect: g.isCorrect,
        rating,
        fastOnly: primaryOutcome.fastOnlyApplied,
      })
      .where(
        and(eq(mockExamItems.mockSessionId, sessionId), eq(mockExamItems.position, row.position)),
      );

    await tx
      .update(learnerItemExposure)
      .set({
        answeredAt: row.answeredAt ?? finalizedAt,
        isCorrect: g.isCorrect,
        flagged: row.flagged,
      })
      .where(
        and(
          eq(learnerItemExposure.attemptId, sessionId),
          eq(learnerItemExposure.itemId, row.itemId),
        ),
      );
  }

  // Mark unanswered items explicitly as isCorrect=false, rating=NULL (zero FSRS penalty!).
  for (const row of itemRows) {
    if (row.selectedDisplay === null) {
      await tx
        .update(mockExamItems)
        .set({ isCorrect: false, rating: null, fastOnly: false })
        .where(
          and(eq(mockExamItems.mockSessionId, sessionId), eq(mockExamItems.position, row.position)),
        );
    }
  }

  for (const conceptId of changedConcepts) {
    const m = memories.get(conceptId) as ConceptMemory;
    const values = {
      learnerId,
      conceptId,
      fsrsState: m.fsrsState,
      stability: m.stability,
      stabilityFast: m.stabilityFast,
      difficulty: m.difficulty,
      reps: m.reps,
      lapses: m.lapses,
      scheduledDays: m.scheduledDays,
      learningStep: m.learningStep,
      accuracyEma: m.accuracyEma,
      transferCount: m.transferCount,
      dueAt: m.dueAt,
      lastReviewAt: m.lastReviewAt,
      updatedAt: finalizedAt,
    };
    await tx
      .insert(learnerConceptState)
      .values(values)
      .onConflictDoUpdate({
        target: [learnerConceptState.learnerId, learnerConceptState.conceptId],
        set: { ...values },
      });
  }
  if (reviewLogRows.length > 0) {
    await tx.insert(conceptReviewLog).values(reviewLogRows);
  }

  for (const code of touchedCodes) {
    const record = records.get(code) as MisconceptionRecord;
    const prior = misconceptionRows.find((r) => r.code === code);
    const values = {
      learnerId,
      code,
      status: record.status,
      evidenceSource: record.evidenceSource,
      observationCount: record.observationCount,
      streak: record.streak,
      firstObservedAt: prior?.firstObservedAt ?? finalizedAt,
      lastObservedAt: eventRows.some(
        (e) =>
          e.code === code && e.eventType !== "streak_progress" && e.eventType !== "streak_reset",
      )
        ? finalizedAt
        : (prior?.lastObservedAt ?? finalizedAt),
      remediatedAt: record.remediatedAt ? new Date(record.remediatedAt) : null,
      updatedAt: finalizedAt,
    };
    await tx
      .insert(learnerMisconceptions)
      .values(values)
      .onConflictDoUpdate({
        target: [learnerMisconceptions.learnerId, learnerMisconceptions.code],
        set: { ...values },
      });
  }
  if (eventRows.length > 0) {
    await tx.insert(learnerMisconceptionEvents).values(eventRows);
  }

  const report = buildMockExamReport({
    mode: session.mode as MockSittingMode,
    status: targetStatus,
    items: itemRows.map((row) => ({
      position: row.position,
      itemId: row.itemId,
      scenarioId: row.scenarioId as ExamScenarioId,
      examDomain: row.examDomain as ExamDomainId,
      selectedDisplay: isOptionLetter(row.selectedDisplay) ? row.selectedDisplay : null,
      flagged: row.flagged,
      isCorrect: gradedByItem.get(row.itemId)?.isCorrect ?? false,
    })),
  });

  const [updated] = await tx
    .update(mockExamSessions)
    .set({
      status: targetStatus,
      finalizedAt,
      scoreCorrect: report.scoreCorrect,
      answeredCount: report.answeredCount,
      unansweredCount: report.unansweredCount,
      weightedAccuracy: report.weightedAccuracy,
      simulatedReadinessScore: report.simulatedReadinessScore,
      reportSummary: report,
    })
    .where(eq(mockExamSessions.mockSessionId, sessionId))
    .returning();
  if (!updated) {
    throw new Error("mock_exam_sessions finalization returned no row");
  }
  return updated;
}

async function finalizeExpiredTx(
  tx: AppTransaction,
  catalog: AssessmentCatalog,
  learnerId: string,
  now: Date,
): Promise<boolean> {
  const [active] = await tx
    .select()
    .from(mockExamSessions)
    .where(
      and(eq(mockExamSessions.learnerId, learnerId), eq(mockExamSessions.status, "in_progress")),
    )
    .for("update")
    .limit(1);
  if (!active) return false;
  if (now.getTime() < active.expiresAt.getTime()) return true;

  await finalizeMockSessionTx(tx, catalog, active, "timed_out", active.expiresAt);
  return false;
}

async function buildFinalizedViewTx(
  tx: AppTransaction,
  catalog: AssessmentCatalog,
  session: typeof mockExamSessions.$inferSelect,
  now: Date,
): Promise<FinalizedMockSessionView> {
  const itemRows = await tx
    .select()
    .from(mockExamItems)
    .where(eq(mockExamItems.mockSessionId, session.mockSessionId))
    .orderBy(asc(mockExamItems.position));

  const items: MockDebriefItemView[] = itemRows.map((row) => {
    const pub = catalog.getPublicItem(row.itemId);
    const key = catalog.getKey(row.itemId);
    if (!pub || !key || !isOptionOrder(row.optionOrder)) {
      throw new Error(
        `Mock session ${session.mockSessionId} cannot build debrief for ${row.itemId}`,
      );
    }
    const order = row.optionOrder;
    const selectedDisplay = isOptionLetter(row.selectedDisplay) ? row.selectedDisplay : null;
    const chosenAuthored = selectedDisplay ? authoredLetterAt(order, selectedDisplay) : null;
    const misconceptionCode =
      selectedDisplay && row.isCorrect === false && chosenAuthored
        ? key.distractorMisconceptions[chosenAuthored]
        : undefined;
    const misconception = misconceptionCode
      ? catalog.getMisconception(misconceptionCode)
      : undefined;

    return {
      position: row.position,
      itemId: row.itemId,
      scenarioId: row.scenarioId as ExamScenarioId,
      examDomain: row.examDomain as ExamDomainId,
      scenarioBrief: pub.scenarioBrief,
      artifactExhibit: pub.artifactExhibit ?? null,
      stem: pub.stem,
      options: {
        A: pub.options[order[0]],
        B: pub.options[order[1]],
        C: pub.options[order[2]],
        D: pub.options[order[3]],
      },
      selectedDisplay,
      correctDisplay: displayLetterOf(order, key.correctOption),
      isCorrect: row.isCorrect === true,
      flagged: row.flagged,
      memoryReviewEmitted: selectedDisplay !== null,
      optionRationales: {
        A: key.distractorRationales[order[0]],
        B: key.distractorRationales[order[1]],
        C: key.distractorRationales[order[2]],
        D: key.distractorRationales[order[3]],
      },
      correctRationale: key.winningRationale,
      misconception: misconception
        ? {
            code: misconception.code,
            title: misconception.title,
            remediationHint: misconception.remediationHint,
          }
        : null,
    };
  });

  const readiness = await loadReadinessSnapshotTx(tx, session.learnerId, now);
  return {
    status: session.status as Exclude<MockSessionStatus, "in_progress">,
    sessionId: session.mockSessionId,
    mode: session.mode as MockSittingMode,
    blueprintVersion: session.blueprintVersion,
    sampledScenarios: session.sampledScenarios as ExamScenarioId[],
    startedAt: session.startedAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    finalizedAt: (session.finalizedAt ?? session.startedAt).toISOString(),
    report: session.reportSummary as MockExamReportSummary,
    items,
    readiness,
  };
}

/**
 * Checks whether the Learner currently has an active (non-expired) Mock Exam sitting.
 * Automatically finalizes any expired session (`timed_out`) so the Tutor unlocks cleanly.
 */
export async function hasActiveMockExamSession(
  db: AppDb,
  learnerId: string,
  clock: Clock,
  catalog?: AssessmentCatalog,
): Promise<boolean> {
  const now = clock.now();
  return withLearnerTx(db, learnerId, async (tx) => {
    const [active] = await tx
      .select({
        mockSessionId: mockExamSessions.mockSessionId,
        expiresAt: mockExamSessions.expiresAt,
      })
      .from(mockExamSessions)
      .where(
        and(eq(mockExamSessions.learnerId, learnerId), eq(mockExamSessions.status, "in_progress")),
      )
      .limit(1);
    if (!active) return false;
    if (now.getTime() < active.expiresAt.getTime()) return true;
    if (catalog) {
      await lockLearnerAssessment(tx, learnerId);
      return finalizeExpiredTx(tx, catalog, learnerId, now);
    }
    return false;
  });
}

export async function getMockExamOverview(
  deps: MockExamServiceDeps,
  input: { learnerId: string },
): Promise<MockExamOverviewView> {
  const { learnerId } = input;
  const now = deps.clock.now();

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerAssessment(tx, learnerId);
    await finalizeExpiredTx(tx, deps.catalog, learnerId, now);

    const [active] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(eq(mockExamSessions.learnerId, learnerId), eq(mockExamSessions.status, "in_progress")),
      )
      .limit(1);

    const exposures = await tx
      .select()
      .from(learnerItemExposure)
      .where(
        and(eq(learnerItemExposure.learnerId, learnerId), eq(learnerItemExposure.pool, "mock")),
      );

    const descriptors = buildPoolDescriptors(deps.catalog, exposures, []);
    const probe = assembleMockExam({
      pool: descriptors,
      allowRepeatPractice: false,
      seedBase: "overview-probe",
    });
    const unseenMockItems = descriptors.filter((d) => d.lastExposedAt === null).length;

    let activeSession: MockExamOverviewView["activeSession"] = null;
    if (active) {
      const items = await tx
        .select({
          selectedDisplay: mockExamItems.selectedDisplay,
          flagged: mockExamItems.flagged,
        })
        .from(mockExamItems)
        .where(eq(mockExamItems.mockSessionId, active.mockSessionId));
      activeSession = {
        sessionId: active.mockSessionId,
        mode: active.mode as MockSittingMode,
        startedAt: active.startedAt.toISOString(),
        expiresAt: active.expiresAt.toISOString(),
        answeredCount: items.filter((i) => i.selectedDisplay !== null).length,
        flaggedCount: items.filter((i) => i.flagged).length,
        itemCount: active.itemCount,
        serverNow: now.toISOString(),
      };
    }

    const readiness = await loadReadinessSnapshotTx(tx, learnerId, now);
    const historyRows = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(eq(mockExamSessions.learnerId, learnerId), ne(mockExamSessions.status, "in_progress")),
      )
      .orderBy(desc(mockExamSessions.finalizedAt));

    const history: MockSessionHistoryEntry[] = historyRows.map((row) => ({
      sessionId: row.mockSessionId,
      mode: row.mode as MockSittingMode,
      status: row.status as Exclude<MockSessionStatus, "in_progress">,
      blueprintVersion: row.blueprintVersion,
      sampledScenarios: row.sampledScenarios as ExamScenarioId[],
      scoreCorrect: row.scoreCorrect ?? 0,
      itemCount: row.itemCount,
      answeredCount: row.answeredCount ?? 0,
      unansweredCount: row.unansweredCount ?? row.itemCount,
      weightedAccuracy: row.weightedAccuracy,
      simulatedReadinessScore: row.simulatedReadinessScore,
      startedAt: row.startedAt.toISOString(),
      finalizedAt: (row.finalizedAt ?? row.startedAt).toISOString(),
    }));

    return {
      blueprintVersion: ACTIVE_BLUEPRINT_VERSION,
      durationMinutes: MOCK_EXAM_DURATION_MINUTES,
      itemCount: MOCK_EXAM_ITEM_COUNT,
      totalMockItems: descriptors.length,
      unseenMockItems,
      canStartStrict: probe.kind === "assembled",
      requiresRepeatConfirmation: probe.kind === "requires_repeat_confirmation",
      insufficientBank: probe.kind === "insufficient_mock_bank",
      activeSession,
      readiness,
      history,
    };
  });
}

export async function startMockExam(
  deps: MockExamServiceDeps,
  input: { learnerId: string; confirmRepeatPractice?: boolean },
): Promise<InProgressMockSessionView> {
  const { learnerId } = input;
  const now = deps.clock.now();

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerAssessment(tx, learnerId);
    await finalizeExpiredTx(tx, deps.catalog, learnerId, now);

    // Resume an already-active sitting cleanly without resetting expiresAt.
    const [existing] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(eq(mockExamSessions.learnerId, learnerId), eq(mockExamSessions.status, "in_progress")),
      )
      .limit(1);
    if (existing) {
      return inProgressViewTx(tx, existing, now);
    }

    const exposures = await tx
      .select()
      .from(learnerItemExposure)
      .where(
        and(eq(learnerItemExposure.learnerId, learnerId), eq(learnerItemExposure.pool, "mock")),
      );
    const priorItems = await tx
      .select({
        itemId: mockExamItems.itemId,
        optionOrder: mockExamItems.optionOrder,
      })
      .from(mockExamItems)
      .innerJoin(mockExamSessions, eq(mockExamSessions.mockSessionId, mockExamItems.mockSessionId))
      .where(eq(mockExamItems.learnerId, learnerId))
      .orderBy(desc(mockExamSessions.startedAt));

    const descriptors = buildPoolDescriptors(deps.catalog, exposures, priorItems);
    const assembly = assembleMockExam({
      pool: descriptors,
      allowRepeatPractice: input.confirmRepeatPractice === true,
      rng: deps.rng,
      seedBase: deps.newSeed?.() ?? randomUUID(),
    });

    if (assembly.kind === "insufficient_mock_bank") {
      throw new MockExamError("insufficient_mock_bank", assembly.reason, {
        availableCount: assembly.availableCount,
      });
    }
    if (assembly.kind === "requires_repeat_confirmation") {
      throw new MockExamError("repeat_confirmation_required", assembly.reason, {
        unseenCount: assembly.unseenCount,
        totalMockPoolCount: assembly.totalMockPoolCount,
      });
    }

    const expiresAt = new Date(now.getTime() + MOCK_EXAM_DURATION_MS);
    const [session] = await tx
      .insert(mockExamSessions)
      .values({
        learnerId,
        mode: assembly.mode,
        status: "in_progress",
        blueprintVersion: ACTIVE_BLUEPRINT_VERSION,
        sampledScenarios: [...assembly.sampledScenarios],
        allocationSummary: assembly.allocation,
        itemCount: assembly.items.length,
        startedAt: now,
        expiresAt,
        repeatConfirmedAt: assembly.mode === "repeat_practice" ? now : null,
      })
      .returning();
    if (!session) {
      throw new Error("mock_exam_sessions insert returned no row");
    }

    // Zero rows inserted into learner_item_exposure here: exposure records ONLY on actual delivery!
    await tx.insert(mockExamItems).values(
      assembly.items.map((item) => ({
        mockSessionId: session.mockSessionId,
        learnerId,
        position: item.position,
        itemId: item.itemId,
        scenarioId: item.scenarioId,
        mockBlock: item.mockBlock,
        examDomain: item.examDomain,
        optionOrder: [...item.optionOrder],
      })),
    );

    return inProgressViewTx(tx, session, now);
  });
}

export async function getMockExamSession(
  deps: MockExamServiceDeps,
  input: { learnerId: string; sessionId: string },
): Promise<MockSessionView | null> {
  const now = deps.clock.now();
  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    await lockLearnerAssessment(tx, input.learnerId);
    let [session] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(
          eq(mockExamSessions.mockSessionId, input.sessionId),
          eq(mockExamSessions.learnerId, input.learnerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!session) return null;

    if (session.status === "in_progress" && now.getTime() >= session.expiresAt.getTime()) {
      session = await finalizeMockSessionTx(
        tx,
        deps.catalog,
        session,
        "timed_out",
        session.expiresAt,
      );
    }

    if (session.status === "in_progress") {
      return inProgressViewTx(tx, session, now);
    }
    return buildFinalizedViewTx(tx, deps.catalog, session, now);
  });
}

/**
 * On-demand single-item delivery. Immediately persists `delivered_at` and inserts
 * into `learner_item_exposure` (idempotent on reloads) with zero keys or rationales.
 */
export async function getMockExamItem(
  deps: MockExamServiceDeps,
  input: { learnerId: string; sessionId: string; position: number },
): Promise<MockExamItemView> {
  if (
    !Number.isInteger(input.position) ||
    input.position < 1 ||
    input.position > MOCK_EXAM_ITEM_COUNT
  ) {
    throw new MockExamError(
      "invalid_position",
      `Position must be between 1 and ${MOCK_EXAM_ITEM_COUNT}.`,
    );
  }
  const now = deps.clock.now();

  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    await lockLearnerAssessment(tx, input.learnerId);
    const [session] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(
          eq(mockExamSessions.mockSessionId, input.sessionId),
          eq(mockExamSessions.learnerId, input.learnerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!session) {
      throw new MockExamError("session_not_found", "Mock Exam session not found.");
    }
    if (session.status === "in_progress" && now.getTime() >= session.expiresAt.getTime()) {
      await finalizeMockSessionTx(tx, deps.catalog, session, "timed_out", session.expiresAt);
      throw new MockExamError(
        "session_expired",
        "Time expired. Your Mock Exam has been finalized.",
      );
    }
    if (session.status !== "in_progress") {
      throw new MockExamError("session_not_active", "This Mock Exam session has already ended.");
    }

    const [row] = await tx
      .select()
      .from(mockExamItems)
      .where(
        and(
          eq(mockExamItems.mockSessionId, input.sessionId),
          eq(mockExamItems.position, input.position),
        ),
      )
      .limit(1);
    if (!row) {
      throw new MockExamError("item_not_found", "Question slot not found.");
    }

    const pub = deps.catalog.getPublicItem(row.itemId);
    if (!pub || !isOptionOrder(row.optionOrder)) {
      throw new Error(`Mock item ${row.itemId} unavailable in catalog.`);
    }

    if (row.deliveredAt === null) {
      await tx
        .update(mockExamItems)
        .set({ deliveredAt: now })
        .where(
          and(
            eq(mockExamItems.mockSessionId, input.sessionId),
            eq(mockExamItems.position, input.position),
          ),
        );
      await tx
        .insert(learnerItemExposure)
        .values({
          learnerId: input.learnerId,
          itemId: row.itemId,
          attemptId: input.sessionId,
          pool: "mock",
          deliveredAt: now,
          displayPosition: row.position,
        })
        .onConflictDoNothing({
          target: [learnerItemExposure.attemptId, learnerItemExposure.itemId],
        });
    }

    const order = row.optionOrder;
    return {
      sessionId: session.mockSessionId,
      mode: session.mode as MockSittingMode,
      position: row.position,
      scenarioId: row.scenarioId as ExamScenarioId,
      scenarioBrief: pub.scenarioBrief,
      artifactExhibit: pub.artifactExhibit ?? null,
      stem: pub.stem,
      options: {
        A: pub.options[order[0]],
        B: pub.options[order[1]],
        C: pub.options[order[2]],
        D: pub.options[order[3]],
      },
      selectedDisplay: isOptionLetter(row.selectedDisplay) ? row.selectedDisplay : null,
      flagged: row.flagged,
      expiresAt: session.expiresAt.toISOString(),
      serverNow: now.toISOString(),
    };
  });
}

export async function saveMockExamAnswer(
  deps: MockExamServiceDeps,
  input: {
    learnerId: string;
    sessionId: string;
    position: number;
    selectedDisplay?: DisplayLetter | null;
    flagged?: boolean;
  },
): Promise<{
  position: number;
  selectedDisplay: DisplayLetter | null;
  flagged: boolean;
  answeredCount: number;
  flaggedCount: number;
  expiresAt: string;
  serverNow: string;
}> {
  if (
    !Number.isInteger(input.position) ||
    input.position < 1 ||
    input.position > MOCK_EXAM_ITEM_COUNT
  ) {
    throw new MockExamError(
      "invalid_position",
      `Position must be between 1 and ${MOCK_EXAM_ITEM_COUNT}.`,
    );
  }
  if (
    input.selectedDisplay !== undefined &&
    input.selectedDisplay !== null &&
    !isOptionLetter(input.selectedDisplay)
  ) {
    throw new MockExamError("invalid_answer", "Selected option must be A, B, C, D, or null.");
  }
  const now = deps.clock.now();

  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    await lockLearnerAssessment(tx, input.learnerId);
    const [session] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(
          eq(mockExamSessions.mockSessionId, input.sessionId),
          eq(mockExamSessions.learnerId, input.learnerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!session) {
      throw new MockExamError("session_not_found", "Mock Exam session not found.");
    }
    if (session.status === "in_progress" && now.getTime() >= session.expiresAt.getTime()) {
      await finalizeMockSessionTx(tx, deps.catalog, session, "timed_out", session.expiresAt);
      throw new MockExamError(
        "session_expired",
        "Time expired. Your Mock Exam has been finalized.",
      );
    }
    if (session.status !== "in_progress") {
      throw new MockExamError("session_not_active", "This Mock Exam session has already ended.");
    }

    const [row] = await tx
      .select()
      .from(mockExamItems)
      .where(
        and(
          eq(mockExamItems.mockSessionId, input.sessionId),
          eq(mockExamItems.position, input.position),
        ),
      )
      .limit(1);
    if (!row) {
      throw new MockExamError("item_not_found", "Question slot not found.");
    }
    if (row.deliveredAt === null) {
      throw new MockExamError(
        "item_not_delivered",
        "Question must be loaded before saving an answer.",
      );
    }

    const nextSelected =
      input.selectedDisplay === undefined ? row.selectedDisplay : input.selectedDisplay;
    const nextFlagged = input.flagged === undefined ? row.flagged : input.flagged;

    await tx
      .update(mockExamItems)
      .set({
        selectedDisplay: nextSelected,
        flagged: nextFlagged,
        answeredAt:
          input.selectedDisplay === undefined
            ? row.answeredAt
            : input.selectedDisplay === null
              ? null
              : now,
      })
      .where(
        and(
          eq(mockExamItems.mockSessionId, input.sessionId),
          eq(mockExamItems.position, input.position),
        ),
      );

    const allSlots = await tx
      .select({
        selectedDisplay: mockExamItems.selectedDisplay,
        flagged: mockExamItems.flagged,
      })
      .from(mockExamItems)
      .where(eq(mockExamItems.mockSessionId, input.sessionId));

    return {
      position: input.position,
      selectedDisplay: isOptionLetter(nextSelected) ? nextSelected : null,
      flagged: nextFlagged,
      answeredCount: allSlots.filter((s) => s.selectedDisplay !== null).length,
      flaggedCount: allSlots.filter((s) => s.flagged).length,
      expiresAt: session.expiresAt.toISOString(),
      serverNow: now.toISOString(),
    };
  });
}

export async function submitMockExam(
  deps: MockExamServiceDeps,
  input: { learnerId: string; sessionId: string; mode: "submit" | "abandon" },
): Promise<FinalizedMockSessionView> {
  const now = deps.clock.now();
  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    await lockLearnerAssessment(tx, input.learnerId);
    let [session] = await tx
      .select()
      .from(mockExamSessions)
      .where(
        and(
          eq(mockExamSessions.mockSessionId, input.sessionId),
          eq(mockExamSessions.learnerId, input.learnerId),
        ),
      )
      .for("update")
      .limit(1);
    if (!session) {
      throw new MockExamError("session_not_found", "Mock Exam session not found.");
    }

    if (session.status === "in_progress") {
      if (now.getTime() >= session.expiresAt.getTime()) {
        session = await finalizeMockSessionTx(
          tx,
          deps.catalog,
          session,
          "timed_out",
          session.expiresAt,
        );
      } else {
        const target = input.mode === "abandon" ? "abandoned" : "submitted";
        session = await finalizeMockSessionTx(tx, deps.catalog, session, target, now);
      }
    }

    return buildFinalizedViewTx(tx, deps.catalog, session, now);
  });
}
