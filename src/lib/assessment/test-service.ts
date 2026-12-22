import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import {
  authoredLetterAt,
  createOptionOrder,
  displayLetterOf,
  isOptionLetter,
  type OptionOrder,
} from "@/core/assessment/option-order";
import type { Clock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptions,
  testAttemptAnswers,
  testAttempts,
} from "@/db/schema";
import type { AssessmentCatalog } from "./catalog";
import {
  bandOf,
  blockedConcepts,
  buildItemView,
  gradeAndPersistMemoryBatch,
  lockLearnerMemory,
  memoryFromRow,
  readMemorySummary,
  readOrders,
  recordFromRow,
} from "./memory-updater";
import type {
  DebriefItemView,
  InProgressAttemptView,
  SubmittedAnswerInput,
  SubmittedAttemptView,
  TestAttemptView,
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

/** Element id of the Widget pane in the Lesson workspace (deep-link target). */
export const LESSON_WIDGET_ANCHOR = "lesson-widget";

export function lessonWidgetHref(lessonId: string): string {
  return `/learn/${lessonId}?from=test#${LESSON_WIDGET_ANCHOR}`;
}

interface AttemptRow {
  readonly attemptId: string;
  readonly lessonId: string;
  readonly itemIds: string[];
  readonly flaggedItemIds: string[];
  readonly optionOrders: unknown;
  readonly startedAt: Date;
}

function inProgressView(catalog: AssessmentCatalog, row: AttemptRow): InProgressAttemptView {
  const orders = readOrders(row.optionOrders);
  const flaggedSet = new Set(row.flaggedItemIds);
  const items = row.itemIds.map((itemId, index) => {
    const item = catalog.getPublicItem(itemId);
    const order = orders[itemId];
    if (!item || !order) {
      throw new Error(`Attempt ${row.attemptId} references unavailable item ${itemId}`);
    }
    return buildItemView(item, order, index + 1);
  });
  return {
    status: "in_progress",
    attemptId: row.attemptId,
    lessonId: row.lessonId,
    startedAt: row.startedAt.toISOString(),
    items,
    flaggedItemIds: row.itemIds.filter((id) => flaggedSet.has(id)),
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
    const view = buildItemView(item, order, index + 1);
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

export async function setTestAttemptItemFlag(
  deps: Pick<TestServiceDeps, "db">,
  input: { learnerId: string; attemptId: string; itemId: string; flagged: boolean },
): Promise<{
  readonly attemptId: string;
  readonly itemId: string;
  readonly flagged: boolean;
  readonly flaggedItemIds: readonly string[];
}> {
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
      .for("update")
      .limit(1);
    if (!attempt) {
      throw new AssessmentError("attempt_not_found", "Test attempt not found.");
    }
    if (attempt.status === "submitted") {
      throw new AssessmentError(
        "attempt_already_submitted",
        "Cannot change flags after a Test attempt is submitted.",
      );
    }
    if (!attempt.itemIds.includes(input.itemId)) {
      throw new AssessmentError("invalid_submission", "Item does not belong to this attempt.");
    }

    const nextSet = new Set(attempt.flaggedItemIds);
    if (input.flagged) {
      nextSet.add(input.itemId);
    } else {
      nextSet.delete(input.itemId);
    }
    const nextFlaggedItemIds = attempt.itemIds.filter((id) => nextSet.has(id));

    await tx
      .update(testAttempts)
      .set({ flaggedItemIds: nextFlaggedItemIds })
      .where(
        and(
          eq(testAttempts.attemptId, input.attemptId),
          eq(testAttempts.learnerId, input.learnerId),
        ),
      );

    return {
      attemptId: input.attemptId,
      itemId: input.itemId,
      flagged: input.flagged,
      flaggedItemIds: nextFlaggedItemIds,
    };
  });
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

    const orderedAnswers = attempt.itemIds.map(
      (itemId) => answerByItem.get(itemId) as SubmittedAnswerInput,
    );
    const reviewContext = attempt.lessonId.startsWith("lesson-6-")
      ? "topic6_synthesis"
      : "lesson_test";
    const graded = await gradeAndPersistMemoryBatch(tx, {
      learnerId,
      attemptId,
      sourcePool: "test",
      reviewContext,
      answers: orderedAnswers,
      orders,
      catalog,
      now,
    });

    await tx.insert(testAttemptAnswers).values(
      graded.answers.map((row) => ({
        attemptId,
        learnerId,
        itemId: row.itemId,
        selectedDisplay: row.selectedDisplay,
        selectedOption: row.selectedOption,
        isCorrect: row.isCorrect,
        flagged: row.flagged,
        rating: row.rating,
        fastOnly: row.fastOnly,
        answeredAt: row.answeredAt,
      })),
    );

    const [updated] = await tx
      .update(testAttempts)
      .set({
        status: "submitted",
        correctCount: graded.correctCount,
        submittedAt: now,
        memorySummary: graded.memory,
      })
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
  readonly band: string;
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
