import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { VirtualClock } from "@/core/ports/clock";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { createDbClient, type DbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  testAttempts,
} from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { createAssessmentCatalog } from "@/lib/assessment/catalog";
import {
  AssessmentError,
  getConceptMasteryBands,
  getTestAttempt,
  hasActiveTestAttempt,
  startTestAttempt,
  submitTestAttempt,
  type TestServiceDeps,
} from "@/lib/assessment/test-service";
import type {
  InProgressAttemptView,
  SubmittedAnswerInput,
  SubmittedAttemptView,
} from "@/lib/assessment/views";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

const LESSON = "lesson-1-1";
const ITEM_1 = "item-test-1-1-01";
const ITEM_2 = "item-test-1-1-02";
const ITEM_3 = "item-test-1-1-03";
const PRIMARY_1 = "d1.loop.stop_reason_control";
const SECONDARY_1 = "d1.loop.termination_antipatterns";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe("Test service on real PG18 (server-authoritative grading + Learner Memory)", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let data: Awaited<ReturnType<typeof loadFullCurriculum>>;
  let clock: VirtualClock;
  let deps: TestServiceDeps;
  let fallbackDeps: TestServiceDeps;
  let isolatedDeps: TestServiceDeps;
  let alice: string;
  let bob: string;
  let carol: string;
  let dave: string;
  let counter = 0;

  /**
   * With `isolateItem1` only item 01 keeps a MIS-LOOP-01 distractor so single-item
   * fallback behaviour can be observed without distinct-item remediation interfering.
   */
  function catalogWith(allowFallback: boolean, isolateItem1 = false) {
    const keys = isolateItem1
      ? data.keys.map((key) =>
          key.itemId === ITEM_3
            ? {
                ...key,
                distractorMisconceptions: { A: "MIS-TOOL-01", B: "MIS-TOOL-05", D: "MIS-TOOL-05" },
              }
            : key.itemId === "item-test-1-1-04"
              ? {
                  ...key,
                  distractorMisconceptions: {
                    A: "MIS-TOOL-01",
                    B: "MIS-TOOL-01",
                    C: "MIS-TOOL-01",
                  },
                }
              : key,
        )
      : data.keys;
    return createAssessmentCatalog({
      publicItems: data.items,
      keys,
      misconceptions: Object.values(MISCONCEPTIONS).map((m) => ({
        code: m.code,
        conceptId: m.conceptId,
        title: m.title,
        remediationHint: m.remediationHint,
        allowSingleItemFallback: allowFallback,
      })),
    });
  }

  function publicItem(itemId: string) {
    const item = data.items.find((i) => i.itemId === itemId);
    if (!item) throw new Error(`missing item ${itemId}`);
    return item;
  }

  function keyOf(itemId: string) {
    const key = data.keyByItemId.get(itemId);
    if (!key) throw new Error(`missing key ${itemId}`);
    return key;
  }

  /** Display letter showing the option whose authored letter is `authored`. */
  function displayOf(view: InProgressAttemptView, itemId: string, authored: "A" | "B" | "C" | "D") {
    const text = publicItem(itemId).options[authored];
    const itemView = view.items.find((i) => i.itemId === itemId);
    const found = (["A", "B", "C", "D"] as const).find((d) => itemView?.options[d] === text);
    if (!found) throw new Error("option text not found in view");
    return found;
  }

  function answers(
    view: InProgressAttemptView,
    overrides: Record<string, "A" | "B" | "C" | "D"> = {},
    flagged: readonly string[] = [],
  ): SubmittedAnswerInput[] {
    return view.items.map((item) => ({
      itemId: item.itemId,
      selected: displayOf(
        view,
        item.itemId,
        overrides[item.itemId] ?? keyOf(item.itemId).correctOption,
      ),
      flagged: flagged.includes(item.itemId),
    }));
  }

  async function run(
    learnerId: string,
    overrides: Record<string, "A" | "B" | "C" | "D"> = {},
    flagged: readonly string[] = [],
    d: TestServiceDeps = deps,
  ): Promise<{ started: InProgressAttemptView; result: SubmittedAttemptView }> {
    const started = await startTestAttempt(d, { learnerId, lessonId: LESSON });
    const result = await submitTestAttempt(d, {
      learnerId,
      attemptId: started.attemptId,
      answers: answers(started, overrides, flagged),
    });
    return { started, result };
  }

  async function conceptRow(learnerId: string, conceptId: string) {
    const rows = await withLearnerTx(app.db, learnerId, (tx) =>
      tx
        .select()
        .from(learnerConceptState)
        .where(
          and(
            eq(learnerConceptState.learnerId, learnerId),
            eq(learnerConceptState.conceptId, conceptId),
          ),
        ),
    );
    return rows[0];
  }

  async function misconceptionRow(learnerId: string, code: string) {
    const rows = await withLearnerTx(app.db, learnerId, (tx) =>
      tx.select().from(learnerMisconceptions).where(eq(learnerMisconceptions.code, code)),
    );
    return rows[0];
  }

  async function newLearner(): Promise<string> {
    counter += 1;
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: `user_svc_${counter}`,
      emailVerifiedAt: clock.now(),
    });
    return learner.learnerId;
  }

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_test_service" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);
    data = await loadFullCurriculum();
    await syncCurriculumToDatabase(admin.db, data);
    clock = new VirtualClock(new Date("2026-05-01T12:00:00.000Z"));
    let seed = 0;
    const base = {
      db: app.db,
      clock,
      newSeed: () => `seed-${++seed}`,
    };
    deps = { ...base, catalog: catalogWith(false) };
    fallbackDeps = { ...base, catalog: catalogWith(true, true) };
    isolatedDeps = { ...base, catalog: catalogWith(false, true) };
    alice = await newLearner();
    bob = await newLearner();
    carol = await newLearner();
    dave = await newLearner();
  });

  afterAll(async () => {
    await app?.close();
    await admin?.close();
    await pg?.stop();
  });

  it("delivers keyless items, records exposure, and resumes the in-progress attempt", async () => {
    const view = await startTestAttempt(deps, { learnerId: alice, lessonId: LESSON });
    expect(view.items).toHaveLength(4);
    const json = JSON.stringify(view);
    for (const key of data.keys) {
      expect(json).not.toContain(key.winningRationale.slice(0, 40));
      for (const rationale of Object.values(key.distractorRationales)) {
        expect(json).not.toContain(rationale.slice(0, 40));
      }
    }
    expect(json).not.toMatch(/correctOption|winningRationale|distractorRationales|MIS-/);
    for (const item of view.items) {
      expect(Object.values(item.options).sort()).toEqual(
        Object.values(publicItem(item.itemId).options).sort(),
      );
    }

    const exposures = await withLearnerTx(app.db, alice, (tx) =>
      tx
        .select()
        .from(learnerItemExposure)
        .where(eq(learnerItemExposure.attemptId, view.attemptId)),
    );
    expect(exposures).toHaveLength(4);
    expect(exposures.every((e) => e.pool === "test" && e.answeredAt === null)).toBe(true);

    expect(await hasActiveTestAttempt(app.db, alice, LESSON)).toBe(true);
    const resumed = await startTestAttempt(deps, { learnerId: alice, lessonId: LESSON });
    expect(resumed.attemptId).toBe(view.attemptId);
    expect(await getTestAttempt(deps, { learnerId: alice, attemptId: view.attemptId })).toEqual(
      view,
    );

    // Abandon via a full submission so later tests start fresh for alice.
    await submitTestAttempt(deps, {
      learnerId: alice,
      attemptId: view.attemptId,
      answers: answers(view),
    });
    expect(await hasActiveTestAttempt(app.db, alice, LESSON)).toBe(false);
  });

  it("reveals A–D rationales mapped to display letters and persists history after submission", async () => {
    clock.advanceMs(30 * DAY);
    const { started, result } = await run(bob, { [ITEM_1]: "B" });
    expect(result.correctCount).toBe(3);
    expect(result.lessonHref).toMatch(/^\/learn\/lesson-1-1\?from=test#/);

    for (const item of result.items) {
      const key = keyOf(item.itemId);
      const startedItem = started.items.find((i) => i.itemId === item.itemId);
      for (const display of ["A", "B", "C", "D"] as const) {
        const authored = (["A", "B", "C", "D"] as const).find(
          (a) => publicItem(item.itemId).options[a] === item.options[display],
        );
        expect(item.options[display]).toBe(startedItem?.options[display]);
        expect(item.optionRationales[display]).toBe(
          key.distractorRationales[authored as "A" | "B" | "C" | "D"],
        );
      }
      expect(item.correct).toBe(displayOf(started, item.itemId, keyOf(item.itemId).correctOption));
      expect(item.correctRationale).toBe(key.winningRationale);
    }
    const wrong = result.items.find((i) => i.itemId === ITEM_1);
    expect(wrong?.isCorrect).toBe(false);
    expect(wrong?.misconception?.code).toBe("MIS-LOOP-01");

    const [row] = await withLearnerTx(app.db, bob, (tx) =>
      tx.select().from(testAttempts).where(eq(testAttempts.attemptId, started.attemptId)),
    );
    expect(row?.status).toBe("submitted");
    expect(row?.correctCount).toBe(3);
    const exposures = await withLearnerTx(app.db, bob, (tx) =>
      tx
        .select()
        .from(learnerItemExposure)
        .where(eq(learnerItemExposure.attemptId, started.attemptId)),
    );
    expect(exposures.every((e) => e.answeredAt !== null && e.isCorrect !== null)).toBe(true);

    const reread = await getTestAttempt(deps, { learnerId: bob, attemptId: started.attemptId });
    expect(reread).toEqual(result);
  });

  it("always reviews the primary Concept and gives secondary Again only via a mapped Misconception", async () => {
    // bob: ITEM_1 option B (MIS-LOOP-01 -> secondary concept) was wrong above.
    const log = await withLearnerTx(app.db, bob, (tx) => tx.select().from(conceptReviewLog));
    const item1 = log.filter((r) => r.sourceItemId === ITEM_1);
    expect(item1.map((r) => [r.role, r.conceptId, r.rating]).sort()).toEqual(
      [
        ["primary", PRIMARY_1, 1],
        ["secondary", SECONDARY_1, 1],
      ].sort(),
    );
    // Correct items yield only a primary review rated Good (fresh, unflagged).
    const item3 = log.filter((r) => r.sourceItemId === ITEM_3);
    expect(item3).toHaveLength(1);
    expect(item3[0]).toMatchObject({
      role: "primary",
      rating: 3,
      isCorrect: true,
      fastOnly: false,
    });
    expect(await misconceptionRow(bob, "MIS-LOOP-01")).toMatchObject({
      status: "active",
      evidenceSource: "assessment",
    });

    // carol: ITEM_2 option D -> MIS-ORCH-02 whose Concept is not a listed secondary.
    const { result } = await run(carol, { [ITEM_2]: "D" });
    expect(result.correctCount).toBe(3);
    const carolLog = await withLearnerTx(app.db, carol, (tx) => tx.select().from(conceptReviewLog));
    const item2 = carolLog.filter((r) => r.sourceItemId === ITEM_2);
    expect(item2).toHaveLength(1);
    expect(item2[0]).toMatchObject({ role: "primary", rating: 1 });
  });

  it("limits a same-item retake inside 24h to fast stability and reshuffles option order", async () => {
    const first = await run(alice);
    const afterFirst = await conceptRow(alice, PRIMARY_1);

    clock.advanceMs(2 * HOUR);
    const second = await run(alice);
    const afterSecond = await conceptRow(alice, PRIMARY_1);

    expect(afterSecond?.stability).toBe(afterFirst?.stability);
    expect(afterSecond?.dueAt.getTime()).toBe(afterFirst?.dueAt.getTime());
    expect(afterSecond?.reps).toBe(afterFirst?.reps);
    expect(afterSecond?.stabilityFast).not.toBe(afterFirst?.stabilityFast);

    const reviews = await withLearnerTx(app.db, alice, (tx) =>
      tx
        .select()
        .from(conceptReviewLog)
        .where(eq(conceptReviewLog.attemptId, second.started.attemptId)),
    );
    expect(reviews.length).toBeGreaterThan(0);
    expect(reviews.every((r) => r.fastOnly && r.rating === 2)).toBe(true);
    expect(reviews.every((r) => r.stabilityAfter === r.stabilityBefore)).toBe(true);

    for (const item of second.started.items) {
      const before = first.started.items.find((i) => i.itemId === item.itemId);
      expect(Object.values(item.options)).not.toEqual(Object.values(before?.options ?? {}));
    }
  });

  it("rates a flagged correct answer Hard and a ≥7-day repeat Good, advancing long-term memory", async () => {
    const before = await conceptRow(dave, PRIMARY_1);
    expect(before).toBeUndefined();
    const flaggedRun = await run(dave, {}, [ITEM_1]);
    const flaggedReview = (
      await withLearnerTx(app.db, dave, (tx) =>
        tx.select().from(conceptReviewLog).where(eq(conceptReviewLog.sourceItemId, ITEM_1)),
      )
    )[0];
    expect(flaggedReview).toMatchObject({ rating: 2, isCorrect: true, fastOnly: false });
    expect(flaggedRun.result.correctCount).toBe(4);

    const stateBefore = await conceptRow(dave, PRIMARY_1);
    clock.advanceMs(8 * DAY);
    await run(dave);
    const stateAfter = await conceptRow(dave, PRIMARY_1);
    expect(stateAfter?.reps).toBeGreaterThan(stateBefore?.reps ?? 0);
    expect(stateAfter?.stability).toBeGreaterThan(0);
    const reviews = await withLearnerTx(app.db, dave, (tx) =>
      tx
        .select()
        .from(conceptReviewLog)
        .where(
          and(eq(conceptReviewLog.sourceItemId, ITEM_1), eq(conceptReviewLog.fastOnly, false)),
        ),
    );
    expect(reviews.map((r) => r.rating).sort()).toEqual([2, 3]);
  });

  it("reports live continuous Mastery Bands that decay with time", async () => {
    const bands = await getConceptMasteryBands({ ...deps }, { learnerId: dave });
    const band = bands.find((b) => b.conceptId === PRIMARY_1);
    expect(band).toBeDefined();
    expect(band?.band).not.toBe("unseen");
    clock.advanceMs(900 * DAY);
    const decayed = await getConceptMasteryBands({ ...deps }, { learnerId: dave });
    expect(decayed.find((b) => b.conceptId === PRIMARY_1)?.band).toBe("fragile");
  });

  it("remediates only after two unassisted correct answers on distinct items, then regresses on a miss", async () => {
    const learner = await newLearner();
    // Same-sitting correct answers never count as remediation evidence for a trapped code.
    await run(learner, { [ITEM_1]: "B" });
    const afterObserved = await misconceptionRow(learner, "MIS-LOOP-01");
    expect(afterObserved).toMatchObject({
      status: "active",
      observationCount: 1,
    });

    // Items 01 and 04 are correct but item 03 hits another trap, resetting the streak.
    clock.advanceMs(2 * DAY);
    await run(learner, { [ITEM_3]: "A" });
    expect((await misconceptionRow(learner, "MIS-LOOP-01"))?.status).toBe("active");

    clock.advanceMs(2 * DAY);
    const { result } = await run(learner);
    expect(result.memory.misconceptions.map((m) => m.event)).toContain("remediated");
    const done = await misconceptionRow(learner, "MIS-LOOP-01");
    expect(done?.status).toBe("remediated");
    expect(done?.remediatedAt).not.toBeNull();
    // Fix #13: remediated does NOT overwrite lastObservedAt!
    expect(done?.lastObservedAt.getTime()).toBe(afterObserved?.lastObservedAt.getTime());

    clock.advanceMs(2 * DAY);
    await run(learner, { [ITEM_1]: "C" });
    expect(await misconceptionRow(learner, "MIS-LOOP-01")).toMatchObject({
      status: "regressed",
      observationCount: 2,
    });

    const events = await withLearnerTx(app.db, learner, (tx) =>
      tx
        .select()
        .from(learnerMisconceptionEvents)
        .where(eq(learnerMisconceptionEvents.code, "MIS-LOOP-01")),
    );
    expect(events.map((e) => e.eventType)).toEqual(
      expect.arrayContaining([
        "observed",
        "streak_progress",
        "streak_reset",
        "remediated",
        "regressed",
      ]),
    );
  });

  it("honours allowSingleItemFallback only for repeats spaced at least 24h apart", async () => {
    const withFallback = await newLearner();
    const without = await newLearner();
    for (const [learner, d] of [
      [withFallback, fallbackDeps],
      [without, isolatedDeps],
    ] as const) {
      await run(learner, { [ITEM_1]: "B" }, [], d);
      clock.advanceMs(2 * HOUR);
      await run(learner, {}, [], d); // first correct: streak credit, same item only
      clock.advanceMs(2 * HOUR);
      await run(learner, {}, [], d); // repeat inside 24h: no credit
      expect(await misconceptionRow(learner, "MIS-LOOP-01")).toMatchObject({ status: "active" });
      clock.advanceMs(26 * HOUR);
      await run(learner, {}, [], d); // repeat ≥ 24h after the credited answer
    }
    expect(await misconceptionRow(withFallback, "MIS-LOOP-01")).toMatchObject({
      status: "remediated",
    });
    expect(await misconceptionRow(without, "MIS-LOOP-01")).toMatchObject({ status: "active" });
  });

  it("rejects double submits and incomplete answers without persisting partial state", async () => {
    const learner = await newLearner();
    const started = await startTestAttempt(deps, { learnerId: learner, lessonId: LESSON });
    const full = answers(started);

    await expect(
      submitTestAttempt(deps, {
        learnerId: learner,
        attemptId: started.attemptId,
        answers: full.slice(1),
      }),
    ).rejects.toMatchObject({ code: "invalid_submission" });
    const untouched = await withLearnerTx(app.db, learner, (tx) =>
      tx.select().from(conceptReviewLog),
    );
    expect(untouched).toHaveLength(0);
    expect(await hasActiveTestAttempt(app.db, learner, LESSON)).toBe(true);

    await submitTestAttempt(deps, {
      learnerId: learner,
      attemptId: started.attemptId,
      answers: full,
    });
    await expect(
      submitTestAttempt(deps, { learnerId: learner, attemptId: started.attemptId, answers: full }),
    ).rejects.toBeInstanceOf(AssessmentError);
    await expect(
      submitTestAttempt(deps, { learnerId: learner, attemptId: started.attemptId, answers: full }),
    ).rejects.toMatchObject({ code: "attempt_already_submitted" });
  });

  it("isolates attempts between Learners", async () => {
    const started = await startTestAttempt(deps, { learnerId: carol, lessonId: LESSON });
    expect(await getTestAttempt(deps, { learnerId: bob, attemptId: started.attemptId })).toBeNull();
    await expect(
      submitTestAttempt(deps, {
        learnerId: bob,
        attemptId: started.attemptId,
        answers: answers(started),
      }),
    ).rejects.toMatchObject({ code: "attempt_not_found" });
    await expect(
      startTestAttempt(deps, { learnerId: bob, lessonId: "lesson-9-9" }),
    ).rejects.toMatchObject({ code: "lesson_has_no_test" });
  });

  it("uses topic6_synthesis reviewContext for Topic 6 lessons (Easy novel-scenario transfer)", async () => {
    const learner = await newLearner();
    const priorItem = data.items.find((i) => i.itemId === "item-mock-s6-h1-01");
    if (!priorItem) throw new Error("Missing prior S6 mock item");
    const conceptId = "d1.workflows.programmatic_prerequisite_gates";
    const priorAt = new Date(clock.now().getTime() - 2 * DAY);

    await withLearnerTx(app.db, learner, async (tx) => {
      await tx.insert(learnerConceptState).values({
        learnerId: learner,
        conceptId,
        reps: 1,
        stability: 2,
        stabilityFast: 2,
        difficulty: 5,
        accuracyEma: 1,
        dueAt: clock.now(),
        lastReviewAt: priorAt,
      });
      await tx.insert(conceptReviewLog).values({
        learnerId: learner,
        conceptId,
        sourceItemId: priorItem.itemId,
        sourcePool: "mock",
        role: "primary",
        rating: 3,
        isCorrect: true,
        fastOnly: false,
        elapsedDays: 0,
        stabilityBefore: 0,
        stabilityAfter: 2,
        stabilityFastBefore: 0,
        stabilityFastAfter: 2,
        dueAfter: clock.now(),
        reviewedAt: priorAt,
      });
    });

    const started = await startTestAttempt(deps, { learnerId: learner, lessonId: "lesson-6-1" });
    const result = await submitTestAttempt(deps, {
      learnerId: learner,
      attemptId: started.attemptId,
      answers: answers(started),
    });
    const conceptUpdate = result.memory.concepts.find((c) => c.conceptId === conceptId);
    const review = conceptUpdate?.reviews.find((r) => r.itemId === "item-test-6-1-01");
    expect(review?.rating).toBe(4);
  });
});
