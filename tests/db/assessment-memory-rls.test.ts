import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { createDbClient, type DbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  conceptReviewLog,
  learnerConceptState,
  learnerItemExposure,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  testAttemptAnswers,
  testAttempts,
} from "@/db/schema";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

async function expectPermissionDenied(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    const messages: string[] = [];
    for (let e: unknown = error; e instanceof Error; e = e.cause) messages.push(e.message);
    expect(messages.join(" | ")).toMatch(/permission denied/);
    return;
  }
  throw new Error("expected the statement to be rejected with permission denied");
}

const NOW = new Date("2026-05-01T12:00:00.000Z");
const CONCEPT = "d1.loop.stop_reason_control";
const ITEM = "item-test-1-1-01";

describe("Assessment & Learner Memory tables enforce FORCE RLS on real PG18", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let alice: string;
  let bob: string;
  let aliceAttempt: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_assessment_memory_rls" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);
    await syncCurriculumToDatabase(admin.db, await loadFullCurriculum());
    alice = (
      await resolveOrCreateLearner(app.db, { workosUserId: "user_alice", emailVerifiedAt: NOW })
    ).learnerId;
    bob = (await resolveOrCreateLearner(app.db, { workosUserId: "user_bob", emailVerifiedAt: NOW }))
      .learnerId;

    await withLearnerTx(app.db, alice, async (tx) => {
      const [attempt] = await tx
        .insert(testAttempts)
        .values({
          learnerId: alice,
          lessonId: "lesson-1-1",
          itemIds: [ITEM],
          optionOrders: { [ITEM]: ["A", "B", "C", "D"] },
          itemCount: 1,
        })
        .returning({ attemptId: testAttempts.attemptId });
      aliceAttempt = attempt?.attemptId ?? "";
      await tx.insert(testAttemptAnswers).values({
        attemptId: aliceAttempt,
        learnerId: alice,
        itemId: ITEM,
        selectedDisplay: "A",
        selectedOption: "A",
        isCorrect: true,
        rating: 3,
        answeredAt: NOW,
      });
      await tx.insert(learnerItemExposure).values({
        learnerId: alice,
        itemId: ITEM,
        attemptId: aliceAttempt,
        pool: "test",
        displayPosition: 0,
      });
      await tx
        .insert(learnerConceptState)
        .values({ learnerId: alice, conceptId: CONCEPT, dueAt: NOW });
      await tx.insert(conceptReviewLog).values({
        learnerId: alice,
        conceptId: CONCEPT,
        sourceItemId: ITEM,
        sourcePool: "test",
        role: "primary",
        rating: 3,
        isCorrect: true,
        stabilityBefore: 0,
        stabilityAfter: 3.9,
        stabilityFastBefore: 0,
        stabilityFastAfter: 3.1,
        dueAfter: NOW,
        reviewedAt: NOW,
      });
      await tx.insert(learnerMisconceptions).values({
        learnerId: alice,
        code: "MIS-LOOP-01",
        status: "active",
        evidenceSource: "assessment",
        observationCount: 1,
        firstObservedAt: NOW,
        lastObservedAt: NOW,
      });
      await tx.insert(learnerMisconceptionEvents).values({
        learnerId: alice,
        code: "MIS-LOOP-01",
        eventType: "observed",
        toStatus: "active",
        evidenceSource: "assessment",
        occurredAt: NOW,
      });
    });
  }, 180_000);

  afterAll(async () => {
    await admin?.close();
    await app?.close();
    await pg?.stop();
  });

  const tables = [
    ["test_attempts", testAttempts],
    ["test_attempt_answers", testAttemptAnswers],
    ["learner_item_exposure", learnerItemExposure],
    ["learner_concept_state", learnerConceptState],
    ["concept_review_log", conceptReviewLog],
    ["learner_misconceptions", learnerMisconceptions],
    ["learner_misconception_events", learnerMisconceptionEvents],
  ] as const;

  it.each(tables)(
    "isolates %s per Learner and fails closed without a Learner context",
    async (_name, table) => {
      const own = await withLearnerTx(app.db, alice, (tx) => tx.select().from(table));
      expect(own).toHaveLength(1);
      const other = await withLearnerTx(app.db, bob, (tx) => tx.select().from(table));
      expect(other).toHaveLength(0);
      const unscoped = await app.db.select().from(table);
      expect(unscoped).toHaveLength(0);
    },
  );

  it("rejects writes that claim another Learner's id", async () => {
    await expect(
      withLearnerTx(app.db, bob, (tx) =>
        tx.insert(learnerConceptState).values({ learnerId: alice, conceptId: CONCEPT, dueAt: NOW }),
      ),
    ).rejects.toThrow();
    await expect(
      withLearnerTx(app.db, bob, (tx) =>
        tx.insert(testAttempts).values({
          learnerId: alice,
          lessonId: "lesson-1-1",
          itemIds: [ITEM],
          optionOrders: {},
          itemCount: 1,
        }),
      ),
    ).rejects.toThrow();
  });

  it("makes the review log, answers and Misconception audit history append-only", async () => {
    for (const table of [conceptReviewLog, testAttemptAnswers, learnerMisconceptionEvents]) {
      await expectPermissionDenied(() =>
        withLearnerTx(app.db, alice, (tx) => tx.update(table).set({ learnerId: alice })),
      );
    }
    for (const table of [
      conceptReviewLog,
      testAttemptAnswers,
      learnerMisconceptionEvents,
      testAttempts,
      learnerConceptState,
      learnerMisconceptions,
      learnerItemExposure,
    ]) {
      await expectPermissionDenied(() => withLearnerTx(app.db, alice, (tx) => tx.delete(table)));
    }
  });

  it("keeps FORCE ROW LEVEL SECURITY on every new Learner-owned table", async () => {
    const result = await admin.db.execute(
      sql`SELECT relname FROM pg_class WHERE relname = ANY(${sql.raw(
        `ARRAY[${tables.map(([n]) => `'${n}'`).join(",")}]`,
      )}) AND relrowsecurity AND relforcerowsecurity`,
    );
    expect(result.rows).toHaveLength(tables.length);
  });
});
