import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { gradeAnswer } from "@/core/assessment/grading";
import {
  authoredLetterAt,
  createOptionOrder,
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
import { classifyMasteryBand, type MasteryBand } from "@/core/memory/mastery-band";
import {
  applyMisconceptionObservation,
  isMisconceptionOpen,
  type MisconceptionObservation,
  type MisconceptionRecord,
  type MisconceptionStatus,
  type StreakEntry,
} from "@/core/memory/misconception-machine";
import { mapObjectiveRating } from "@/core/memory/rating";
import type { Clock } from "@/core/ports/clock";
import type { AssessmentItemPublic } from "@/curriculum/schema";
import type { AppDb } from "@/db/client";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  testAttemptAnswers,
  testAttempts,
} from "@/db/schema";
import type { AssessmentCatalog } from "./catalog";
import type {
  ConceptMemoryUpdate,
  DebriefItemView,
  InProgressAttemptView,
  MemoryReviewSummary,
  MemorySummary,
  MisconceptionUpdate,
  SubmittedAnswerInput,
  SubmittedAttemptView,
  TestAttemptView,
  TestItemView,
} from "./views";

export type AssessmentErrorCode =
  "lesson_has_no_test" | "attempt_not_found" | "attempt_already_submitted" | "invalid_submission";

export class AssessmentError extends Error {
  constructor(
    readonly code: AssessmentErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AssessmentError";
  }
}

export interface TestServiceDeps {
  readonly db: AppDb;
  readonly clock: Clock;
  readonly catalog: AssessmentCatalog;
  /** Seed source for option shuffling; defaults to a random UUID. */
  readonly newSeed?: () => string;
}

const MS_PER_HOUR = 3_600_000;
/** Element id of the Widget pane in the Lesson workspace (deep-link target). */
export const LESSON_WIDGET_ANCHOR = "lesson-widget";

export function lessonWidgetHref(lessonId: string): string {
  return `/learn/${lessonId}?from=test#${LESSON_WIDGET_ANCHOR}`;
}

async function lockLearnerMemory(tx: AppTransaction, learnerId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`assessment:${learnerId}`}, 0))`,
  );
}

function readOrders(raw: unknown): Record<string, OptionOrder> {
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

function itemView(item: AssessmentItemPublic, order: OptionOrder, position: number): TestItemView {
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

interface AttemptRow {
  readonly attemptId: string;
  readonly lessonId: string;
  readonly itemIds: string[];
  readonly optionOrders: unknown;
  readonly startedAt: Date;
}

function inProgressView(catalog: AssessmentCatalog, row: AttemptRow): InProgressAttemptView {
  const orders = readOrders(row.optionOrders);
  const items = row.itemIds.map((itemId, index) => {
    const item = catalog.getPublicItem(itemId);
    const order = orders[itemId];
    if (!item || !order) {
      throw new Error(`Attempt ${row.attemptId} references unavailable item ${itemId}`);
    }
    return itemView(item, order, index + 1);
  });
  return {
    status: "in_progress",
    attemptId: row.attemptId,
    lessonId: row.lessonId,
    startedAt: row.startedAt.toISOString(),
    items,
  };
}

export async function hasActiveTestAttempt(
  db: AppDb,
  learnerId: string,
  lessonId?: string,
): Promise<boolean> {
  const rows = await withLearnerTx(db, learnerId, (tx) =>
    tx
      .select({ attemptId: testAttempts.attemptId })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.learnerId, learnerId),
          eq(testAttempts.status, "in_progress"),
          lessonId === undefined ? undefined : eq(testAttempts.lessonId, lessonId),
        ),
      )
      .limit(1),
  );
  return rows.length > 0;
}

export async function startTestAttempt(
  deps: TestServiceDeps,
  input: { learnerId: string; lessonId: string },
): Promise<InProgressAttemptView> {
  const { learnerId, lessonId } = input;
  const items = deps.catalog.getLessonTestItems(lessonId);
  if (items.length === 0) {
    throw new AssessmentError("lesson_has_no_test", `Lesson ${lessonId} has no Test yet.`);
  }

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerMemory(tx, learnerId);

    const [open] = await tx
      .select()
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.learnerId, learnerId),
          eq(testAttempts.lessonId, lessonId),
          eq(testAttempts.status, "in_progress"),
        ),
      )
      .limit(1);
    if (open) {
      return inProgressView(deps.catalog, open);
    }

    const [previous] = await tx
      .select({ optionOrders: testAttempts.optionOrders })
      .from(testAttempts)
      .where(and(eq(testAttempts.learnerId, learnerId), eq(testAttempts.lessonId, lessonId)))
      .orderBy(desc(testAttempts.startedAt))
      .limit(1);
    const previousOrders = readOrders(previous?.optionOrders);

    const seedBase = deps.newSeed?.() ?? randomUUID();
    const orders: Record<string, OptionOrder> = {};
    for (const item of items) {
      orders[item.itemId] = createOptionOrder(
        `${seedBase}:${item.itemId}`,
        previousOrders[item.itemId],
      );
    }

    const now = deps.clock.now();
    const [attempt] = await tx
      .insert(testAttempts)
      .values({
        learnerId,
        lessonId,
        itemIds: items.map((item) => item.itemId),
        optionOrders: orders,
        itemCount: items.length,
        startedAt: now,
      })
      .returning();
    if (!attempt) {
      throw new Error("test_attempts insert returned no row");
    }
    await tx.insert(learnerItemExposure).values(
      items.map((item, index) => ({
        learnerId,
        itemId: item.itemId,
        attemptId: attempt.attemptId,
        pool: "test",
        deliveredAt: now,
        displayPosition: index + 1,
      })),
    );
    return inProgressView(deps.catalog, attempt);
  });
}

export async function getTestAttempt(
  deps: TestServiceDeps,
  input: { learnerId: string; attemptId: string },
): Promise<TestAttemptView | null> {
  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    const [attempt] = await tx
      .select()
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.attemptId, input.attemptId),
          eq(testAttempts.learnerId, input.learnerId),
        ),
      )
      .limit(1);
    if (!attempt) {
      return null;
    }
    if (attempt.status !== "submitted") {
      return inProgressView(deps.catalog, attempt);
    }
    return buildDebrief(tx, deps.catalog, attempt);
  });
}

type AttemptFullRow = typeof testAttempts.$inferSelect;

async function buildDebrief(
  tx: AppTransaction,
  catalog: AssessmentCatalog,
  attempt: AttemptFullRow,
): Promise<SubmittedAttemptView> {
  const answers = await tx
    .select()
    .from(testAttemptAnswers)
    .where(eq(testAttemptAnswers.attemptId, attempt.attemptId));
  const orders = readOrders(attempt.optionOrders);
  const items: DebriefItemView[] = attempt.itemIds.map((itemId, index) => {
    const item = catalog.getPublicItem(itemId);
    const key = catalog.getKey(itemId);
    const order = orders[itemId];
    const answer = answers.find((a) => a.itemId === itemId);
    if (!item || !key || !order || !answer || !isOptionLetter(answer.selectedDisplay)) {
      throw new Error(`Attempt ${attempt.attemptId} cannot be reconstructed for ${itemId}`);
    }
    const view = itemView(item, order, index + 1);
    const chosenAuthored = authoredLetterAt(order, answer.selectedDisplay);
    const misconceptionCode = answer.isCorrect
      ? undefined
      : key.distractorMisconceptions[chosenAuthored];
    const misconception = misconceptionCode
      ? catalog.getMisconception(misconceptionCode)
      : undefined;
    return {
      ...view,
      chosen: answer.selectedDisplay,
      correct: displayLetterOf(order, key.correctOption),
      isCorrect: answer.isCorrect,
      flagged: answer.flagged,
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
  return {
    status: "submitted",
    attemptId: attempt.attemptId,
    lessonId: attempt.lessonId,
    startedAt: attempt.startedAt.toISOString(),
    submittedAt: (attempt.submittedAt ?? attempt.startedAt).toISOString(),
    correctCount: attempt.correctCount ?? 0,
    itemCount: attempt.itemCount,
    items,
    memory: readMemorySummary(attempt.memorySummary),
    lessonHref: lessonWidgetHref(attempt.lessonId),
  };
}

function readMemorySummary(raw: unknown): MemorySummary {
  if (raw !== null && typeof raw === "object" && "concepts" in raw && "misconceptions" in raw) {
    return raw as MemorySummary;
  }
  return { concepts: [], misconceptions: [] };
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

function blockedConcepts(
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

async function bandOf(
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

export async function submitTestAttempt(
  deps: TestServiceDeps,
  input: { learnerId: string; attemptId: string; answers: readonly SubmittedAnswerInput[] },
): Promise<SubmittedAttemptView> {
  const { learnerId, attemptId } = input;
  const now = deps.clock.now();
  const { catalog } = deps;

  return withLearnerTx(deps.db, learnerId, async (tx) => {
    await lockLearnerMemory(tx, learnerId);

    const [attempt] = await tx
      .select()
      .from(testAttempts)
      .where(and(eq(testAttempts.attemptId, attemptId), eq(testAttempts.learnerId, learnerId)))
      .for("update")
      .limit(1);
    if (!attempt) {
      throw new AssessmentError("attempt_not_found", "Test attempt not found.");
    }
    if (attempt.status === "submitted") {
      throw new AssessmentError(
        "attempt_already_submitted",
        "This Test attempt was already submitted.",
      );
    }

    const orders = readOrders(attempt.optionOrders);
    const answerByItem = new Map<string, SubmittedAnswerInput>();
    for (const answer of input.answers) {
      if (
        !attempt.itemIds.includes(answer.itemId) ||
        answerByItem.has(answer.itemId) ||
        !isOptionLetter(answer.selected)
      ) {
        throw new AssessmentError(
          "invalid_submission",
          "Submitted answers do not match this attempt.",
        );
      }
      answerByItem.set(answer.itemId, answer);
    }
    if (answerByItem.size !== attempt.itemIds.length) {
      throw new AssessmentError(
        "invalid_submission",
        "Every item in the attempt must be answered before submitting.",
      );
    }

    // ---- load Learner Memory ------------------------------------------------------------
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
    const graded = attempt.itemIds.map((itemId) => {
      const key = catalog.getKey(itemId);
      const order = orders[itemId];
      const answer = answerByItem.get(itemId);
      if (!key || !order || !answer) {
        throw new Error(`Attempt ${attemptId} cannot be graded for ${itemId}`);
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
      return { itemId, key, answer, chosenAuthored, result };
    });

    // Prior answered exposure for each item (other attempts only).
    const priorExposures = await tx
      .select({ itemId: learnerItemExposure.itemId, answeredAt: learnerItemExposure.answeredAt })
      .from(learnerItemExposure)
      .where(
        and(
          inArray(learnerItemExposure.itemId, [...attempt.itemIds]),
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
    const answerRows: (typeof testAttemptAnswers.$inferInsert)[] = [];
    const misconceptionUpdates: MisconceptionUpdate[] = [];
    const eventRows: (typeof learnerMisconceptionEvents.$inferInsert)[] = [];
    const touchedCodes = new Set<string>();
    const changedConcepts = new Set<string>();
    let correctCount = 0;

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
      reviewLogRows.push({
        learnerId,
        conceptId,
        attemptId,
        sourceItemId: itemId,
        sourcePool: "test",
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

    for (const { itemId, key, answer, chosenAuthored, result } of graded) {
      if (result.isCorrect) {
        correctCount += 1;
      }
      const lastAt = lastAnswered.get(itemId);
      const decision = mapObjectiveRating({
        isCorrect: result.isCorrect,
        isFlagged: answer.flagged,
        priorExposureHoursAgo: lastAt ? (now.getTime() - lastAt.getTime()) / MS_PER_HOUR : null,
        context: "lesson_test",
        priorConceptReps: memories.get(key.primaryConceptId)?.reps ?? 0,
      });
      const fastOnly = result.isCorrect && decision.sameItemWithin24h;
      const rating = decision.rating as 1 | 2 | 3 | 4;

      await applyReview(key.primaryConceptId, "primary", itemId, {
        rating,
        isCorrect: result.isCorrect,
        isNovelTransfer: decision.isNovelTransfer,
        fastOnly,
      });
      for (const conceptId of result.secondaryAgainConceptIds) {
        await applyReview(conceptId, "secondary", itemId, {
          rating: 1,
          isCorrect: false,
          isNovelTransfer: false,
          fastOnly: false,
        });
      }

      // ---- Misconception evidence ----------------------------------------------------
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
        attemptId,
        learnerId,
        itemId,
        selectedDisplay: answer.selected,
        selectedOption: chosenAuthored,
        isCorrect: result.isCorrect,
        flagged: answer.flagged,
        rating,
        fastOnly: reviewLogRows.some(
          (r) => r.sourceItemId === itemId && r.role === "primary" && r.fastOnly === true,
        ),
        answeredAt: now,
      });
    }
    await Promise.all(beforeBandJobs);

    // ---- persist -----------------------------------------------------------------------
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
            e.code === code && e.eventType !== "streak_progress" && e.eventType !== "streak_reset",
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
    await tx.insert(testAttemptAnswers).values(answerRows);
    for (const row of answerRows) {
      await tx
        .update(learnerItemExposure)
        .set({ answeredAt: now, isCorrect: row.isCorrect, flagged: row.flagged })
        .where(
          and(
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
    const memory: MemorySummary = { concepts, misconceptions: misconceptionUpdates };

    const [updated] = await tx
      .update(testAttempts)
      .set({ status: "submitted", correctCount, submittedAt: now, memorySummary: memory })
      .where(eq(testAttempts.attemptId, attemptId))
      .returning();
    if (!updated) {
      throw new Error("test_attempts update returned no row");
    }
    return buildDebrief(tx, catalog, updated);
  });
}

export interface ConceptBandView {
  readonly conceptId: string;
  readonly band: MasteryBand;
  readonly retrievability: number;
  readonly reps: number;
  readonly dueAt: string;
}

/** Live Mastery Bands for every Concept the Learner has been reviewed on. */
export async function getConceptMasteryBands(
  deps: TestServiceDeps,
  input: { learnerId: string },
): Promise<ConceptBandView[]> {
  const now = deps.clock.now();
  return withLearnerTx(deps.db, input.learnerId, async (tx) => {
    const rows = await tx
      .select()
      .from(learnerConceptState)
      .where(eq(learnerConceptState.learnerId, input.learnerId));
    const misconceptionRows = await tx
      .select()
      .from(learnerMisconceptions)
      .where(eq(learnerMisconceptions.learnerId, input.learnerId));
    const blocked = blockedConcepts(
      deps.catalog,
      new Map(misconceptionRows.map((row) => [row.code, recordFromRow(row)] as const)),
    );
    const result: ConceptBandView[] = [];
    for (const row of rows) {
      const b = await bandOf(memoryFromRow(row), blocked.has(row.conceptId), now);
      result.push({
        conceptId: row.conceptId,
        band: b.band,
        retrievability: b.retrievability,
        reps: row.reps,
        dueAt: row.dueAt.toISOString(),
      });
    }
    return result;
  });
}
