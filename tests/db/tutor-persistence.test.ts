import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type DbClient } from "@/db/client";
import {
  createPostgresTutorRepository,
  loadFrozenLearnerMemorySnapshot,
} from "@/db/repositories/tutor-sessions";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  concepts,
  learnerConceptState,
  learnerMisconceptions,
  misconceptions,
  tutorMessages,
  tutorSessions,
} from "@/db/schema";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

describe("Tutor PG18 schema, FORCE RLS & repository", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let learnerA: string;
  let learnerB: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);

    const a = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_tutor_rls_a",
      emailVerifiedAt: new Date("2026-12-22T00:00:00.000Z"),
    });
    const b = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_tutor_rls_b",
      emailVerifiedAt: new Date("2026-12-22T00:00:00.000Z"),
    });
    learnerA = a.learnerId;
    learnerB = b.learnerId;
  });

  afterAll(async () => {
    await app?.close();
    await admin?.close();
    await pg?.stop();
  });

  it("enables and forces RLS and grants least-privilege DML (no DELETE) to intercept_app", async () => {
    const rlsRows = await admin.db.execute<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(sql`
      SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ('tutor_sessions', 'tutor_messages')
      ORDER BY c.relname
    `);
    expect(rlsRows.rows).toEqual([
      { relname: "tutor_messages", relrowsecurity: true, relforcerowsecurity: true },
      { relname: "tutor_sessions", relrowsecurity: true, relforcerowsecurity: true },
    ]);

    const deletePrivilege = await admin.db.execute<{
      sessions_del: boolean;
      messages_del: boolean;
      public_sel: boolean;
    }>(sql`
      SELECT
        has_table_privilege('intercept_app', 'public.tutor_sessions', 'DELETE') AS sessions_del,
        has_table_privilege('intercept_app', 'public.tutor_messages', 'DELETE') AS messages_del,
        has_table_privilege('public', 'public.tutor_sessions', 'SELECT') AS public_sel
    `);
    expect(deletePrivilege.rows[0]).toEqual({
      sessions_del: false,
      messages_del: false,
      public_sel: false,
    });
  });

  it("isolates Tutor Sessions and Messages across Learners under intercept_app", async () => {
    const repo = createPostgresTutorRepository(app.db);
    const created = await repo.createSession({
      learnerId: learnerA,
      scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-22T01:00:00.000Z"),
    });

    const msg = await repo.appendMessage({
      learnerId: learnerA,
      tutorSessionId: created.tutorSessionId,
      role: "assistant",
      content: "Check stop_reason.",
      reasoningContent: "Exact secret thinking trace.",
      toolCalls: [
        {
          id: "call_1",
          type: "function",
          function: { name: "widget_set_step", arguments: '{"stepIndex":2}' },
        },
      ],
      finishReason: "tool_calls",
      promptTokens: 4120,
      cachedTokens: 3584,
      completionTokens: 1840,
      reasoningTokens: 1410,
      estimatedCostMicroUsd: 59_500n,
      now: new Date("2026-12-22T01:00:05.000Z"),
    });

    expect(msg.reasoningContent).toBe("Exact secret thinking trace.");
    expect(msg.estimatedCostMicroUsd).toBe(59_500n);
    expect(msg.seq).toBe(1);

    // Learner B sees nothing.
    expect(await repo.getSessionById(learnerB, created.tutorSessionId)).toBeNull();
    expect(await repo.listMessagesForSession(learnerB, created.tutorSessionId)).toEqual([]);

    // Without app.current_learner_id, intercept_app sees 0 rows.
    const unscoped = await app.db
      .select()
      .from(tutorSessions)
      .where(eq(tutorSessions.tutorSessionId, created.tutorSessionId));
    expect(unscoped).toEqual([]);

    // Cross-learner INSERT fails RLS WITH CHECK.
    await expect(
      withLearnerTx(app.db, learnerB, (tx) =>
        tx.insert(tutorMessages).values({
          tutorSessionId: created.tutorSessionId,
          learnerId: learnerA,
          seq: 99,
          role: "user",
          content: "forged",
        }),
      ),
    ).rejects.toThrow();

    // Concurrent appends allocate distinct sequential seq numbers.
    const concurrent = await Promise.all([
      repo.appendMessage({
        learnerId: learnerA,
        tutorSessionId: created.tutorSessionId,
        role: "user",
        content: "parallel A",
        now: new Date("2026-12-22T01:01:00.000Z"),
      }),
      repo.appendMessage({
        learnerId: learnerA,
        tutorSessionId: created.tutorSessionId,
        role: "user",
        content: "parallel B",
        now: new Date("2026-12-22T01:01:00.000Z"),
      }),
    ]);
    expect(concurrent.map((m) => m.seq).sort((a, b) => a - b)).toEqual([2, 3]);
  });

  it("atomically rolls over a session, nulls out old reasoning_content, and links superseded_by_session_id", async () => {
    const repo = createPostgresTutorRepository(app.db);
    const oldSession = await repo.createSession({
      learnerId: learnerA,
      scope: { scopeType: "lesson", lessonId: "lesson-1-2" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-22T02:00:00.000Z"),
    });
    await repo.appendMessage({
      learnerId: learnerA,
      tutorSessionId: oldSession.tutorSessionId,
      role: "assistant",
      content: "Turn 20 answer",
      reasoningContent: "Sensitive reasoning to prune",
      now: new Date("2026-12-22T02:05:00.000Z"),
    });

    const rolled = await repo.rolloverSessionAndPruneReasoning({
      learnerId: learnerA,
      oldSessionId: oldSession.tutorSessionId,
      rolloverSummary: "Covered stop_reason and tool_result bundling.",
      newFrozenMemorySnapshot:
        '{"concepts":[{"band":"developing","bucket":"due_soon","id":"c1"}],"misconceptions":[]}',
      now: new Date("2026-12-22T02:10:00.000Z"),
    });

    expect(rolled.newSession.status).toBe("active");
    expect(rolled.newSession.rolloverSummary).toBe("Covered stop_reason and tool_result bundling.");
    expect(rolled.oldSession.status).toBe("rolled_over");
    expect(rolled.oldSession.supersededBySessionId).toBe(rolled.newSession.tutorSessionId);
    expect(rolled.oldSession.reasoningPrunedAt).not.toBeNull();

    const oldMessages = await repo.listMessagesForSession(learnerA, oldSession.tutorSessionId);
    expect(oldMessages[0]?.content).toBe("Turn 20 answer");
    expect(oldMessages[0]?.reasoningContent).toBeNull();
  });

  it("closes session and nulls reasoning_content, and prunes inactive sessions past TTL", async () => {
    const repo = createPostgresTutorRepository(app.db);
    const s1 = await repo.createSession({
      learnerId: learnerA,
      scope: { scopeType: "lesson", lessonId: "lesson-1-3" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-20T00:00:00.000Z"),
    });
    await repo.appendMessage({
      learnerId: learnerA,
      tutorSessionId: s1.tutorSessionId,
      role: "assistant",
      content: "Closed reply",
      reasoningContent: "To be cleared on close",
      now: new Date("2026-12-20T00:01:00.000Z"),
    });

    const closed = await repo.closeSessionAndPruneReasoning(
      learnerA,
      s1.tutorSessionId,
      new Date("2026-12-20T00:10:00.000Z"),
    );
    expect(closed?.status).toBe("closed");
    expect(closed?.reasoningPrunedAt).not.toBeNull();
    expect(
      (await repo.listMessagesForSession(learnerA, s1.tutorSessionId))[0]?.reasoningContent,
    ).toBeNull();

    // Inactive >24h session pruned by cutoff scan
    const stale = await repo.createSession({
      learnerId: learnerA,
      scope: { scopeType: "lesson", lessonId: "lesson-1-4" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-19T00:00:00.000Z"),
    });
    await repo.appendMessage({
      learnerId: learnerA,
      tutorSessionId: stale.tutorSessionId,
      role: "assistant",
      content: "Old reply",
      reasoningContent: "Stale reasoning > 24h",
      now: new Date("2026-12-19T00:01:00.000Z"),
    });

    const prunedCount = await repo.pruneInactiveReasoning(
      learnerA,
      new Date("2026-12-21T00:00:00.000Z"),
      new Date("2026-12-22T00:00:00.000Z"),
    );
    expect(prunedCount).toBe(1);
    expect(
      (await repo.listMessagesForSession(learnerA, stale.tutorSessionId))[0]?.reasoningContent,
    ).toBeNull();
  });

  it("loads frozen Learner Memory snapshot from PG18 with sorted keys and coarse buckets", async () => {
    await admin.db
      .insert(concepts)
      .values({
        conceptId: "d1.loop.stop_reason_control",
        title: "stop_reason control",
        examDomain: 1,
        taskStatementIds: ["1.1"],
        blueprintVersion: "1.2",
        status: "verified",
      })
      .onConflictDoNothing();
    await admin.db
      .insert(misconceptions)
      .values({
        code: "MIS-LOOP-01",
        examDomain: 1,
        conceptId: "d1.loop.stop_reason_control",
        distractorArchetype: "DA-1",
        title: "Checks assistant text instead of stop_reason",
        remediationHint: "Branch strictly on response.stop_reason.",
        allowSingleItemFallback: false,
        blueprintVersion: "1.2",
        status: "verified",
      })
      .onConflictDoNothing();

    const now = new Date("2026-12-22T12:00:00.000Z");
    await withLearnerTx(app.db, learnerB, async (tx) => {
      await tx
        .insert(learnerConceptState)
        .values({
          learnerId: learnerB,
          conceptId: "d1.loop.stop_reason_control",
          reps: 2,
          accuracyEma: 0.4,
          stability: 1,
          stabilityFast: 1,
          dueAt: new Date("2026-12-22T10:00:00.000Z"),
          lastReviewAt: new Date("2026-12-21T10:00:00.000Z"),
        })
        .onConflictDoNothing();
      await tx
        .insert(learnerMisconceptions)
        .values({
          learnerId: learnerB,
          code: "MIS-LOOP-01",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 1,
          firstObservedAt: new Date("2026-12-21T10:00:00.000Z"),
          lastObservedAt: new Date("2026-12-21T10:00:00.000Z"),
        })
        .onConflictDoNothing();
    });

    const snapshot = await loadFrozenLearnerMemorySnapshot(app.db, learnerB, now);
    const parsed = JSON.parse(snapshot) as {
      concepts: Array<{ id: string; band: string; bucket: string }>;
      misconceptions: Array<{ code: string; status: string }>;
    };
    expect(parsed.concepts).toEqual([
      { band: "fragile", bucket: "due_now", id: "d1.loop.stop_reason_control" },
    ]);
    expect(parsed.misconceptions).toMatchObject([{ code: "MIS-LOOP-01", status: "active" }]);
  });
});
