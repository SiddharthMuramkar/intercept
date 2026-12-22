import { eq, sql } from "drizzle-orm";
import { fromDrizzle, PgBoss } from "pg-boss";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  concepts,
  learnerEpisodes,
  learnerMisconceptionEvents,
  misconceptions,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

describe("Layer 3-4 Learner Memory RLS, pgboss isolation & sweep functions (PG18)", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;
  let learnerAId: string;
  let learnerBId: string;
  let sessionAId: string;
  let sessionBId: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);

    await adminClient.db
      .insert(concepts)
      .values({
        conceptId: "d1.loop.stop_reason_control",
        examDomain: 1,
        taskStatementIds: ["1.1"],
        title: "Branching agentic loops on stop_reason",
        status: "verified",
      })
      .onConflictDoNothing();

    await adminClient.db
      .insert(misconceptions)
      .values({
        code: "MIS-LOOP-01",
        examDomain: 1,
        conceptId: "d1.loop.stop_reason_control",
        distractorArchetype: "DA-1",
        title: "Checking assistant text instead of stop_reason",
        remediationHint: "Always branch on response.stop_reason.",
        status: "verified",
      })
      .onConflictDoNothing();

    const verifiedAt = new Date("2026-12-22T04:00:00.000Z");
    const a = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_mem_rls_a",
      emailVerifiedAt: verifiedAt,
    });
    const b = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_mem_rls_b",
      emailVerifiedAt: verifiedAt,
    });
    learnerAId = a.learnerId;
    learnerBId = b.learnerId;

    sessionAId = await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      const [row] = await tx
        .insert(tutorSessions)
        .values({
          learnerId: learnerAId,
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
          lastActivityAt: new Date("2026-12-20T00:00:00.000Z"),
        })
        .returning({ id: tutorSessions.tutorSessionId });
      if (!row) throw new Error("Failed to insert session A");
      return row.id;
    });

    sessionBId = await withLearnerTx(appClient.db, learnerBId, async (tx) => {
      const [row] = await tx
        .insert(tutorSessions)
        .values({
          learnerId: learnerBId,
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
          lastActivityAt: new Date("2026-12-22T03:59:00.000Z"),
        })
        .returning({ id: tutorSessions.tutorSessionId });
      if (!row) throw new Error("Failed to insert session B");
      return row.id;
    });
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  it("enforces FORCE RLS and least-privilege grants on learner_episodes and tutor_session_summaries", async () => {
    await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      await tx.insert(learnerEpisodes).values({
        learnerId: learnerAId,
        tutorSessionId: sessionAId,
        conceptId: "d1.loop.stop_reason_control",
        examDomain: 1,
        misconceptionCode: "MIS-LOOP-01",
        episodeKind: "confusion",
        summary: "Confused text presence with stop_reason termination.",
        contentHash: "hash-ep-a-1",
      });
      await tx.insert(tutorSessionSummaries).values({
        tutorSessionId: sessionAId,
        learnerId: learnerAId,
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        examDomain: 1,
        summaryText: "Reviewed stop_reason branching.",
        extractionModel: "moonshotai/Kimi-K3.1-Pro-ultra",
        endedAt: new Date("2026-12-20T00:05:00.000Z"),
      });
    });

    // Unscoped reads MUST fail closed (0 rows)
    expect(await appClient.db.select().from(learnerEpisodes)).toHaveLength(0);
    expect(await appClient.db.select().from(tutorSessionSummaries)).toHaveLength(0);

    // Learner B cannot read or update Learner A's episodes or summaries
    await withLearnerTx(appClient.db, learnerBId, async (tx) => {
      expect(await tx.select().from(learnerEpisodes)).toHaveLength(0);
      expect(await tx.select().from(tutorSessionSummaries)).toHaveLength(0);

      const updated = await tx
        .update(learnerEpisodes)
        .set({ summary: "Hijacked" })
        .where(eq(learnerEpisodes.learnerId, learnerAId))
        .returning();
      expect(updated).toHaveLength(0);
    });

    // Learner B cannot forge inserts with Learner A's learner_id
    await expect(
      withLearnerTx(appClient.db, learnerBId, async (tx) =>
        tx.insert(learnerEpisodes).values({
          learnerId: learnerAId,
          tutorSessionId: sessionBId,
          episodeKind: "confusion",
          summary: "Forged episode",
          contentHash: "hash-forged",
        }),
      ),
    ).rejects.toThrow();

    // Non-canonical MIS-* code rejected by FK constraint
    await expect(
      withLearnerTx(appClient.db, learnerAId, async (tx) =>
        tx.insert(learnerEpisodes).values({
          learnerId: learnerAId,
          tutorSessionId: sessionAId,
          misconceptionCode: "MIS-FAKE-99",
          episodeKind: "confusion",
          summary: "Invalid code",
          contentHash: "hash-invalid-mis",
        }),
      ),
    ).rejects.toThrow();

    // Legacy episode_kind values rejected by CHECK constraint after migration 0021
    await expect(
      withLearnerTx(appClient.db, learnerAId, async (tx) =>
        tx.insert(learnerEpisodes).values({
          learnerId: learnerAId,
          tutorSessionId: sessionAId,
          episodeKind: "struggle",
          summary: "Legacy kind rejected",
          contentHash: "hash-legacy-kind",
        }),
      ),
    ).rejects.toThrow();

    // DELETE is denied by least-privilege grants (PostgreSQL SQLSTATE 42501 insufficient_privilege)
    const expectPermissionDenied = async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        expect.unreachable("Expected DELETE to be denied for intercept_app");
      } catch (err) {
        const pgErr = err as { code?: string; cause?: { code?: string; message?: string } };
        const code = pgErr.code ?? pgErr.cause?.code;
        const msg = pgErr.cause?.message ?? String(err);
        expect(code === "42501" || /permission denied/i.test(msg)).toBe(true);
      }
    };

    await expectPermissionDenied(() =>
      withLearnerTx(appClient.db, learnerAId, async (tx) =>
        tx.delete(learnerEpisodes).where(eq(learnerEpisodes.learnerId, learnerAId)),
      ),
    );

    await expectPermissionDenied(() =>
      withLearnerTx(appClient.db, learnerAId, async (tx) =>
        tx.delete(tutorSessionSummaries).where(eq(tutorSessionSummaries.learnerId, learnerAId)),
      ),
    );
  });

  it("permits new audit event types inferred_observed, dismissed, and reset on learner_misconception_events", async () => {
    await withLearnerTx(appClient.db, learnerAId, async (tx) => {
      for (const eventType of ["inferred_observed", "dismissed", "reset"] as const) {
        await tx.insert(learnerMisconceptionEvents).values({
          learnerId: learnerAId,
          code: "MIS-LOOP-01",
          eventType,
          fromStatus: "active",
          toStatus: eventType === "dismissed" ? "dismissed_by_learner" : "active",
          evidenceSource: eventType === "inferred_observed" ? "tutor_chat" : "assessment",
          occurredAt: new Date("2026-12-22T04:10:00.000Z"),
        });
      }
      const rows = await tx.select().from(learnerMisconceptionEvents);
      expect(rows).toHaveLength(3);
    });
  });

  it("starts pg-boss v12 in isolated pgboss schema as intercept_app, supports Drizzle transactional rollback & singletonKey", async () => {
    const boss = new PgBoss({
      connectionString: pg.appUrl,
      schema: "pgboss",
      createSchema: false,
      supervise: false,
      schedule: false,
    });
    await boss.start();
    try {
      await boss.createQueue("learner-session-extract-test", { policy: "exclusive" });

      // Rolled-back Drizzle tx MUST roll back the pg-boss job atomically
      await expect(
        withLearnerTx(appClient.db, learnerAId, async (tx) => {
          const jobId = await boss.send(
            "learner-session-extract-test",
            { learnerId: learnerAId, tutorSessionId: sessionAId },
            { db: fromDrizzle(tx, sql), singletonKey: sessionAId, group: { id: learnerAId } },
          );
          expect(jobId).toBeTruthy();
          throw new Error("force rollback");
        }),
      ).rejects.toThrow("force rollback");

      const afterRollback = await boss.findJobs("learner-session-extract-test", {
        key: sessionAId,
      });
      expect(afterRollback).toHaveLength(0);

      // Committed Drizzle tx persists job, and second enqueue with same singletonKey deduplicates
      const firstId = await withLearnerTx(appClient.db, learnerAId, async (tx) =>
        boss.send(
          "learner-session-extract-test",
          { learnerId: learnerAId, tutorSessionId: sessionAId },
          { db: fromDrizzle(tx, sql), singletonKey: sessionAId, group: { id: learnerAId } },
        ),
      );
      const duplicateId = await withLearnerTx(appClient.db, learnerAId, async (tx) =>
        boss.send(
          "learner-session-extract-test",
          { learnerId: learnerAId, tutorSessionId: sessionAId },
          { db: fromDrizzle(tx, sql), singletonKey: sessionAId, group: { id: learnerAId } },
        ),
      );
      expect(firstId).toBeTruthy();
      expect(duplicateId).toBeNull();

      // Confirm pgboss tables exist strictly in pgboss schema (never public)
      const publicTables = await adminClient.pool.query<{ tablename: string }>(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename LIKE '%boss%'",
      );
      expect(publicTables.rows).toHaveLength(0);
    } finally {
      await boss.stop({ graceful: false });
    }
  });

  it("exposes minimal SECURITY DEFINER sweep functions to intercept_app without leaking transcripts", async () => {
    const idleRes = await appClient.pool.query<{ tutor_session_id: string; learner_id: string }>(
      "SELECT * FROM list_idle_tutor_sessions_for_extraction($1::timestamptz, $2)",
      ["2026-12-22T03:00:00.000Z", 20],
    );
    expect(idleRes.rows).toEqual([{ tutor_session_id: sessionAId, learner_id: learnerAId }]);

    const staleRes = await appClient.pool.query<{ learner_id: string }>(
      "SELECT * FROM list_learners_with_stale_reasoning($1::timestamptz, $2)",
      ["2026-12-21T00:00:00.000Z", 20],
    );
    expect(staleRes.rows).toEqual([{ learner_id: learnerAId }]);
  });
});
