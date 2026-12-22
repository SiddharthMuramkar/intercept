import { and, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { gradeAnswer } from "@/core/assessment/grading";
import {
  authoredLetterAt,
  isOptionOrder,
  type OptionLetter,
  type OptionOrder,
} from "@/core/assessment/option-order";
import {
  type ConceptMemory,
  newConceptMemory,
  retrievability,
  reviewConcept,
} from "@/core/memory/fsrs-review";
import { classifyMasteryBand, type MasteryBand } from "@/core/memory/mastery-band";
import {
  applyMisconceptionObservation,
  isMisconceptionOpen,
  type MisconceptionObservation,
  type MisconceptionRecord,
  type MisconceptionStatus,
  type StreakEntry,
} from "@/core/memory/misconception-machine";
import { mapObjectiveRating, type ReviewContext } from "@/core/memory/rating";
import type { AssessmentItemPublic, AssessmentPool } from "@/curriculum/schema";
import type { AppTransaction } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
} from "@/db/schema";
import type { AssessmentCatalog } from "./catalog";
import type {
  ConceptMemoryUpdate,
  MemoryReviewSummary,
  MemorySummary,
  MisconceptionUpdate,
  SubmittedAnswerInput,
  TestItemView,
} from "./views";

const MS_PER_HOUR = 3_600_000;

export async function lockLearnerMemory(tx: AppTransaction, learnerId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`assessment:${learnerId}`}, 0))`,
  );
}

export function readOrders(raw: unknown): Record<string, OptionOrder> {
  const orders: Record<string, OptionOrder> = {};
  if (raw !== null && typeof raw === "object") {
    for (const [itemId, order] of Object.entries(raw)) {
      if (isOptionOrder(order)) {
        orders[itemId] = order;
      }
    }
  }
  return orders;
}

export function buildItemView(
  item: AssessmentItemPublic,
  order: OptionOrder,
  position: number,
): TestItemView {
  return {
    itemId: item.itemId,
    position,
    scenarioBrief: item.scenarioBrief,
    artifactExhibit: item.artifactExhibit ?? null,
    stem: item.stem,
    options: {
      A: item.options[order[0]],
      B: item.options[order[1]],
      C: item.options[order[2]],
      D: item.options[order[3]],
    },
  };
}

export function readMemorySummary(raw: unknown): MemorySummary {
  if (raw !== null && typeof raw === "object" && "concepts" in raw && "misconceptions" in raw) {
    return raw as MemorySummary;
  }
  return { concepts: [], misconceptions: [] };
}

export function memoryFromRow(row: typeof learnerConceptState.$inferSelect): ConceptMemory {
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

export function recordFromRow(row: typeof learnerMisconceptions.$inferSelect): MisconceptionRecord {
  return {
    status: row.status as MisconceptionStatus,
    evidenceSource: row.evidenceSource as MisconceptionRecord["evidenceSource"],
    observationCount: row.observationCount,
    streak: Array.isArray(row.streak) ? (row.streak as StreakEntry[]) : [],
    remediatedAt: row.remediatedAt?.toISOString() ?? null,
  };
}

export function blockedConcepts(
  catalog: AssessmentCatalog,
  records: ReadonlyMap<string, MisconceptionRecord>,
): Set<string> {
  const blocked = new Set<string>();
  for (const [code, record] of records) {
    const info = catalog.getMisconception(code);
    if (info && isMisconceptionOpen(record.status)) {
      blocked.add(info.conceptId);
    }
  }
  return blocked;
}

export async function bandOf(
  memory: ConceptMemory | undefined,
  blocked: boolean,
  now: Date,
): Promise<{ band: MasteryBand; retrievability: number }> {
  if (!memory || memory.reps === 0) {
    return { band: "unseen", retrievability: 0 };
  }
  const r = await retrievability(memory, now);
  return {
    band: classifyMasteryBand({
      reps: memory.reps,
      accuracyEma: memory.accuracyEma,
      retrievability: r,
      stability: memory.stability,
      transferCount: memory.transferCount,
      misconceptionBlocked: blocked,
    }),
    retrievability: r,
  };
}

export interface GradedAnswerPersistence {
  readonly itemId: string;
  readonly selectedDisplay: OptionLetter;
  readonly selectedOption: OptionLetter;
  readonly isCorrect: boolean;
  readonly flagged: boolean;
  readonly rating: 1 | 2 | 3 | 4;
  readonly isNovelTransfer: boolean;
  readonly fastOnly: boolean;
  readonly answeredAt: Date;
}

export interface GradedBatchResult {
  readonly answers: readonly GradedAnswerPersistence[];
  readonly correctCount: number;
  readonly memory: MemorySummary;
}

/**
 * Shared server-authoritative grading + synchronous FSRS-7 Learner Memory + Misconception
 * persistence engine reused by Lesson Tests (#21) and Scenario Drills (#24).
 *
 * Must run inside `withLearnerTx` with `lockLearnerMemory` held.
 */
export async function gradeAndPersistMemoryBatch(
  tx: AppTransaction,
  input: {
    readonly learnerId: string;
    readonly attemptId: string;
    readonly sourcePool: AssessmentPool;
    readonly reviewContext: ReviewContext;
    readonly answers: readonly SubmittedAnswerInput[];
    readonly orders: Readonly<Record<string, OptionOrder>>;
    readonly catalog: AssessmentCatalog;
    readonly now: Date;
  },
): Promise<GradedBatchResult> {
  const { learnerId, attemptId, sourcePool, reviewContext, orders, catalog, now } = input;
  const itemIds = input.answers.map((a) => a.itemId);

  const conceptRows = await tx
    .select()
    .from(learnerConceptState)
    .where(eq(learnerConceptState.learnerId, learnerId));
  const memories = new Map<string, ConceptMemory>(
    conceptRows.map((row) => [row.conceptId, memoryFromRow(row)] as const),
  );
  const misconceptionRows = await tx
    .select()
    .from(learnerMisconceptions)
    .where(eq(learnerMisconceptions.learnerId, learnerId));
  const records = new Map<string, MisconceptionRecord>(
    misconceptionRows.map((row) => [row.code, recordFromRow(row)] as const),
  );
  const bandsBefore = new Map<string, MasteryBand>();
  const blockedBefore = blockedConcepts(catalog, records);

  // Codes the Learner trapped on in this very sitting do not accrue remediation evidence.
  const trappedCodes = new Set<string>();
  const graded = input.answers.map((answer) => {
    const publicItem = catalog.getPublicItem(answer.itemId);
    const key = catalog.getKey(answer.itemId);
    const order = orders[answer.itemId];
    if (!publicItem || !key || !order) {
      throw new Error(`Attempt ${attemptId} cannot be graded for ${answer.itemId}`);
    }
    const chosenAuthored = authoredLetterAt(order, answer.selected);
    const result = gradeAnswer({
      key,
      chosen: chosenAuthored,
      conceptOfMisconception: (code) => catalog.getMisconception(code)?.conceptId,
    });
    if (result.chosenMisconceptionId) {
      trappedCodes.add(result.chosenMisconceptionId);
    }
    return { itemId: answer.itemId, publicItem, key, answer, chosenAuthored, result };
  });

  // Prior answered exposure for each item (other attempts only).
  const priorExposures = await tx
    .select({ itemId: learnerItemExposure.itemId, answeredAt: learnerItemExposure.answeredAt })
    .from(learnerItemExposure)
    .where(
      and(
        eq(learnerItemExposure.learnerId, learnerId),
        inArray(learnerItemExposure.itemId, itemIds),
        isNotNull(learnerItemExposure.answeredAt),
        ne(learnerItemExposure.attemptId, attemptId),
      ),
    );
  const lastAnswered = new Map<string, Date>();
  for (const exposure of priorExposures) {
    const current = lastAnswered.get(exposure.itemId);
    if (exposure.answeredAt && (!current || exposure.answeredAt > current)) {
      lastAnswered.set(exposure.itemId, exposure.answeredAt);
    }
  }

  // Track which Exam Scenarios the Learner has already been reviewed on per Concept
  // so Easy novel-transfer credit only triggers on a truly novel Exam Scenario.
  const touchedPrimaryConcepts = [...new Set(graded.map((g) => g.key.primaryConceptId))];
  const seenScenariosByConcept = new Map<string, Set<string>>();
  if (reviewContext !== "lesson_test" && touchedPrimaryConcepts.length > 0) {
    const priorConceptLogs = await tx
      .select({
        conceptId: conceptReviewLog.conceptId,
        sourceItemId: conceptReviewLog.sourceItemId,
      })
      .from(conceptReviewLog)
      .where(
        and(
          eq(conceptReviewLog.learnerId, learnerId),
          inArray(conceptReviewLog.conceptId, touchedPrimaryConcepts),
        ),
      );
    for (const row of priorConceptLogs) {
      const scenarioId = catalog.getPublicItem(row.sourceItemId)?.scenarioId;
      if (!scenarioId) continue;
      let set = seenScenariosByConcept.get(row.conceptId);
      if (!set) {
        set = new Set<string>();
        seenScenariosByConcept.set(row.conceptId, set);
      }
      set.add(scenarioId);
    }
  }

  const conceptSummary = new Map<string, { reviews: MemoryReviewSummary[] }>();
  const touchConcept = (conceptId: string) => {
    if (!conceptSummary.has(conceptId)) {
      conceptSummary.set(conceptId, { reviews: [] });
    }
    return conceptSummary.get(conceptId) as { reviews: MemoryReviewSummary[] };
  };
  const beforeBandJobs: Promise<void>[] = [];
  const recordBefore = (conceptId: string) => {
    if (!bandsBefore.has(conceptId)) {
      bandsBefore.set(conceptId, "unseen");
      beforeBandJobs.push(
        bandOf(memories.get(conceptId), blockedBefore.has(conceptId), now).then((b) => {
          bandsBefore.set(conceptId, b.band);
        }),
      );
    }
  };

  const reviewLogRows: (typeof conceptReviewLog.$inferInsert)[] = [];
  const answerRows: GradedAnswerPersistence[] = [];
  const misconceptionUpdates: MisconceptionUpdate[] = [];
  const eventRows: (typeof learnerMisconceptionEvents.$inferInsert)[] = [];
  const touchedCodes = new Set<string>();
  const changedConcepts = new Set<string>();
  let correctCount = 0;

  const applyReview = async (
    conceptId: string,
    role: "primary" | "secondary",
    itemId: string,
    scenarioId: string,
    review: {
      rating: 1 | 2 | 3 | 4;
      isCorrect: boolean;
      isNovelTransfer: boolean;
      fastOnly: boolean;
    },
  ) => {
    recordBefore(conceptId);
    const current = memories.get(conceptId) ?? newConceptMemory(now);
    const outcome = await reviewConcept(current, {
      rating: review.rating,
      now,
      isNovelTransfer: review.isNovelTransfer,
      fastOnly: review.fastOnly,
    });
    memories.set(conceptId, outcome.next);
    changedConcepts.add(conceptId);
    let scenarios = seenScenariosByConcept.get(conceptId);
    if (!scenarios) {
      scenarios = new Set<string>();
      seenScenariosByConcept.set(conceptId, scenarios);
    }
    scenarios.add(scenarioId);

    reviewLogRows.push({
      learnerId,
      conceptId,
      attemptId,
      sourceItemId: itemId,
      sourcePool,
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
      reviewedAt: now,
    });
    touchConcept(conceptId).reviews.push({
      itemId,
      role,
      rating: review.rating,
      fastOnly: outcome.fastOnlyApplied,
    });
    return outcome;
  };

  for (const { itemId, publicItem, key, answer, chosenAuthored, result } of graded) {
    if (result.isCorrect) {
      correctCount += 1;
    }
    const lastAt = lastAnswered.get(itemId);
    const seenScenarios = seenScenariosByConcept.get(key.primaryConceptId);
    const isNovelScenario = !seenScenarios?.has(publicItem.scenarioId);
    const decision = mapObjectiveRating({
      isCorrect: result.isCorrect,
      isFlagged: answer.flagged,
      priorExposureHoursAgo: lastAt ? (now.getTime() - lastAt.getTime()) / MS_PER_HOUR : null,
      context: reviewContext,
      priorConceptReps: memories.get(key.primaryConceptId)?.reps ?? 0,
      isNovelScenario,
    });
    const fastOnly = result.isCorrect && decision.sameItemWithin24h;
    const rating = decision.rating as 1 | 2 | 3 | 4;

    const primaryOutcome = await applyReview(
      key.primaryConceptId,
      "primary",
      itemId,
      publicItem.scenarioId,
      {
        rating,
        isCorrect: result.isCorrect,
        isNovelTransfer: decision.isNovelTransfer,
        fastOnly,
      },
    );
    for (const conceptId of result.secondaryAgainConceptIds) {
      await applyReview(conceptId, "secondary", itemId, publicItem.scenarioId, {
        rating: 1,
        isCorrect: false,
        isNovelTransfer: false,
        fastOnly: false,
      });
    }

    const codes = new Set(Object.values(key.distractorMisconceptions));
    for (const code of codes) {
      if (!code) continue;
      let observation: MisconceptionObservation | null;
      if (result.chosenMisconceptionId === code) {
        observation = { kind: "chose_trap", itemId, at: now };
      } else if (trappedCodes.has(code)) {
        observation = null;
      } else if (result.isCorrect) {
        observation = { kind: "answered_correctly", itemId, at: now, unassisted: true };
      } else {
        observation = { kind: "answered_other_wrong", itemId, at: now };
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
          attemptId,
          occurredAt: now,
        });
        misconceptionUpdates.push({
          code,
          title: catalog.getMisconception(code)?.title ?? code,
          event: event.type,
          statusAfter: event.to,
        });
      }
    }

    answerRows.push({
      itemId,
      selectedDisplay: answer.selected,
      selectedOption: chosenAuthored,
      isCorrect: result.isCorrect,
      flagged: answer.flagged,
      rating,
      isNovelTransfer: decision.isNovelTransfer,
      fastOnly: primaryOutcome.fastOnlyApplied,
      answeredAt: now,
    });
  }
  await Promise.all(beforeBandJobs);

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
      updatedAt: now,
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
    const prior = misconceptionRows.find((row) => row.code === code);
    const values = {
      learnerId,
      code,
      status: record.status,
      evidenceSource: record.evidenceSource,
      observationCount: record.observationCount,
      streak: record.streak,
      firstObservedAt: prior?.firstObservedAt ?? now,
      lastObservedAt: eventRows.some(
        (e) =>
          e.code === code &&
          (e.eventType === "observed" ||
            e.eventType === "reactivated" ||
            e.eventType === "regressed" ||
            e.eventType === "inferred_observed"),
      )
        ? now
        : (prior?.lastObservedAt ?? now),
      remediatedAt: record.remediatedAt ? new Date(record.remediatedAt) : null,
      updatedAt: now,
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
  for (const row of answerRows) {
    await tx
      .update(learnerItemExposure)
      .set({ answeredAt: now, isCorrect: row.isCorrect, flagged: row.flagged })
      .where(
        and(
          eq(learnerItemExposure.learnerId, learnerId),
          eq(learnerItemExposure.attemptId, attemptId),
          eq(learnerItemExposure.itemId, row.itemId),
        ),
      );
  }

  const blockedAfter = blockedConcepts(catalog, records);
  const concepts: ConceptMemoryUpdate[] = [];
  for (const [conceptId, summary] of conceptSummary) {
    const after = await bandOf(memories.get(conceptId), blockedAfter.has(conceptId), now);
    concepts.push({
      conceptId,
      bandBefore: bandsBefore.get(conceptId) ?? "unseen",
      bandAfter: after.band,
      reviews: summary.reviews,
    });
  }

  return {
    answers: answerRows,
    correctCount,
    memory: { concepts, misconceptions: misconceptionUpdates },
  };
}
