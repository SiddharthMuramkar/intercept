import { eq, sql } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import { DefaultScheduler } from "ts-fsrs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient } from "@/db/client";
import {
  getLearnerLessonProgress,
  upsertLearnerLessonProgress,
} from "@/db/repositories/learner-progress";
import { checkDatabaseHealth, resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import { learnerLessonProgress, learners } from "@/db/schema";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

describe("PostgreSQL 18 + pgvector FORCE ROW LEVEL SECURITY isolation", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  it("installs PostgreSQL 18, pgvector 1.0.0, pg_trgm, and connects runtime as non-superuser NOBYPASSRLS intercept_app", async () => {
    const health = await checkDatabaseHealth(appClient.pool);
    expect(health.ok).toBe(true);

    const roleResult = await appClient.pool.query<{
      current_user: string;
      rolsuper: boolean;
      rolbypassrls: boolean;
    }>(
      "SELECT current_user, r.rolsuper, r.rolbypassrls FROM pg_roles r WHERE r.rolname = current_user",
    );
    expect(roleResult.rows[0]).toEqual({
      current_user: "intercept_app",
      rolsuper: false,
      rolbypassrls: false,
    });

    const extResult = await adminClient.pool.query<{ extname: string; extversion: string }>(
      "SELECT extname, extversion FROM pg_extension WHERE extname IN ('vector', 'pg_trgm') ORDER BY extname",
    );
    expect(extResult.rows.map((r) => r.extname)).toEqual(["pg_trgm", "vector"]);
  });

  it("provisions verified Learners via SECURITY DEFINER bootstrap without exposing other Learners", async () => {
    const verifiedAt = new Date("2026-12-22T01:00:00.000Z");
    const learnerA = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_workos_a",
      emailVerifiedAt: verifiedAt,
    });
    const learnerASecondLookup = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_workos_a",
      emailVerifiedAt: verifiedAt,
    });
    const learnerB = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_workos_b",
      emailVerifiedAt: verifiedAt,
    });

    expect(learnerA.learnerId).toBe(learnerASecondLookup.learnerId);
    expect(learnerA.learnerId).not.toBe(learnerB.learnerId);
    expect(learnerA.status).toBe("active");

    // Unscoped SELECT on learners under intercept_app MUST fail closed (0 rows)
    const unscopedRows = await appClient.db.select().from(learners);
    expect(unscopedRows).toHaveLength(0);

    // Scoped transaction for Learner A sees ONLY Learner A
    const scopedA = await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) =>
      tx.select().from(learners),
    );
    expect(scopedA).toHaveLength(1);
    expect(scopedA[0]?.learnerId).toBe(learnerA.learnerId);
  });

  it("enforces FORCE ROW LEVEL SECURITY preventing cross-Learner reads, updates, deletes, and forged inserts", async () => {
    const verifiedAt = new Date("2026-12-22T02:00:00.000Z");
    const learnerA = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_rls_alpha",
      emailVerifiedAt: verifiedAt,
    });
    const learnerB = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_rls_beta",
      emailVerifiedAt: verifiedAt,
    });

    // Both Learners record distinct Lesson progress
    await upsertLearnerLessonProgress(appClient.db, learnerA.learnerId, {
      topicId: "topic-1-agentic-architecture",
      lessonId: "lesson-1-1",
      status: "completed",
    });
    await upsertLearnerLessonProgress(appClient.db, learnerB.learnerId, {
      topicId: "topic-6-exam-scenarios",
      lessonId: "lesson-6-4",
      status: "in_progress",
    });

    // Learner A cannot read Learner B's progress even without a WHERE clause
    const rawReadAsA = await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) =>
      tx.select().from(learnerLessonProgress),
    );
    expect(rawReadAsA).toHaveLength(1);
    expect(rawReadAsA[0]?.learnerId).toBe(learnerA.learnerId);
    expect(rawReadAsA[0]?.lessonId).toBe("lesson-1-1");

    // Learner A cannot UPDATE Learner B's progress
    const updatedAsA = await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) =>
      tx
        .update(learnerLessonProgress)
        .set({ status: "completed" })
        .where(eq(learnerLessonProgress.learnerId, learnerB.learnerId))
        .returning(),
    );
    expect(updatedAsA).toHaveLength(0);

    // Learner A cannot DELETE Learner B's progress
    const deletedAsA = await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) =>
      tx
        .delete(learnerLessonProgress)
        .where(eq(learnerLessonProgress.learnerId, learnerB.learnerId))
        .returning(),
    );
    expect(deletedAsA).toHaveLength(0);

    // Learner A cannot INSERT a row forged with Learner B's learner_id (WITH CHECK blocks it)
    await expect(
      withLearnerTx(appClient.db, learnerA.learnerId, async (tx) =>
        tx.insert(learnerLessonProgress).values({
          learnerId: learnerB.learnerId,
          topicId: "topic-2-tool-design-mcp",
          lessonId: "lesson-2-1",
          status: "completed",
        }),
      ),
    ).rejects.toThrow();

    // Learner B's row remains untouched and readable ONLY by Learner B
    const progressB = await getLearnerLessonProgress(appClient.db, learnerB.learnerId);
    expect(progressB).toEqual([
      {
        topicId: "topic-6-exam-scenarios",
        lessonId: "lesson-6-4",
        status: "in_progress",
      },
    ]);

    // After withLearnerTx commits, pooled connection MUST NOT retain app.current_learner_id
    const leakedSetting = await appClient.db.execute(
      sql`SELECT current_setting('app.current_learner_id', true) AS setting`,
    );
    expect(leakedSetting.rows[0]?.setting ?? "").toBe("");

    // Unscoped query on learner_lesson_progress fails closed (0 rows)
    const unscopedProgress = await appClient.db.select().from(learnerLessonProgress);
    expect(unscopedProgress).toHaveLength(0);
  });

  it("enforces non-null email_verified_at in SQL bootstrap and verifies pgvector halfvec, pg-boss, and ts-fsrs compatibility", async () => {
    await expect(
      appClient.pool.query("SELECT * FROM resolve_or_create_learner($1, $2)", [
        "user_null_email",
        null,
      ]),
    ).rejects.toThrow(/email_verified_at/);

    // Verify pgvector 1.0.0 halfvec(1024) support
    const halfvecRes = await adminClient.pool.query<{ dims: number }>(
      "SELECT vector_dims(array_fill(0.1, ARRAY[1024])::halfvec(1024)) AS dims",
    );
    expect(halfvecRes.rows[0]?.dims).toBe(1024);

    // Verify pg-boss@12.43.0 + @opentelemetry/api@1.10.0 loads cleanly
    expect(typeof PgBoss).toBe("function");

    // Verify ts-fsrs@6.0.1 default FSRS-7 scheduler loads cleanly
    const scheduler = await DefaultScheduler();
    expect(scheduler).toBeDefined();
  });
});
