import { eq, sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { PgBoss } from "pg-boss";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import type { SearchPort } from "@/core/ports/search";
import type {
  TutorCompletionRequest,
  TutorModelPort,
  TutorStreamEvent,
} from "@/core/ports/tutor-model";
import { parseQuotaConfig, usdToMicroUsd } from "@/core/quotas/config";
import { createTurnSearchExecutor } from "@/core/rag/search-tools";
import { LithosAiError } from "@/core/tutor/errors";
import { createDbClient, type DbClient } from "@/db/client";
import { recordGlobalAiSpend } from "@/db/repositories/quotas";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  globalDailyAiSpend,
  learnerActiveStreams,
  learnerDailyUsage,
  learnerTurnEvents,
  systemCircuitBreakers,
  tutorMessages,
  tutorSessions,
} from "@/db/schema";
import {
  handleAdminBreakerResetPost,
  handleAdminBreakersGet,
} from "@/lib/api/admin-breakers-handler";
import { handleTutorMessagePost, handleTutorSessionGet } from "@/lib/api/tutor-handler";
import { runSessionExtraction } from "@/worker/extraction-runner";
import { EXTRACTION_DLQ, EXTRACTION_QUEUE, enqueueSessionExtractionTx } from "@/worker/queues";
import { startMemoryWorker } from "@/worker/runtime";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function fakeAuth(workosUserId: string | null): AuthPort {
  return {
    async getAuthenticatedIdentity() {
      if (!workosUserId) return null;
      return {
        workosUserId,
        email: `${workosUserId}@example.com`,
        emailVerified: true,
        sessionId: `sess_${workosUserId}`,
      };
    },
    async getSignInUrl() {
      return "https://api.workos.com/authorize";
    },
  };
}

function makeLessonContext() {
  return {
    contextPrefix: "Lesson 1.1 context",
    validTargets: {
      nodeIds: ["n1"],
      fileIds: ["f1"],
      presetIds: ["reset"],
      maxStepIndex: 3,
    },
  };
}

async function readAllText(res: Response): Promise<string> {
  return res.text();
}

describe("end-to-end quota, lease, breaker, 402 latch, fallback & zero-DLQ integration", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_quotas_int" });
    admin = createDbClient(pg.adminUrl, { max: 4 });
    app = createDbClient(pg.appUrl, { max: 16 });
  });

  afterAll(async () => {
    await app?.close();
    await admin?.close();
    await pg?.stop();
  });

  beforeEach(async () => {
    await admin.db.execute(sql`
      TRUNCATE TABLE
        learner_active_streams,
        learner_daily_usage,
        learner_turn_events,
        global_daily_ai_spend,
        tutor_messages,
        tutor_sessions
      CASCADE
    `);
    await admin.db.update(systemCircuitBreakers).set({
      state: "closed",
      openedAt: null,
      cooldownUntil: null,
      failureCount: 0,
      meta: {},
    });
  });

  it("enforces active stream 409, records spend, refunds on length_truncated_empty & upstream error, and latches 402 immediately", async () => {
    const clock = new VirtualClock(new Date("2026-12-22T15:00:00.000Z"));
    const cfg = parseQuotaConfig({
      ADMIN_WORKOS_USER_IDS: "user_int_op",
      GLOBAL_DAILY_AI_BUDGET_USD: "25",
    });

    let releaseFirstStream!: () => void;
    let modelCalls = 0;
    let mode: "hold" | "length_empty" | "error_500" | "error_402" | "ok" = "hold";

    const model: TutorModelPort = {
      async *streamCompletion(_req: TutorCompletionRequest): AsyncIterable<TutorStreamEvent> {
        modelCalls += 1;
        if (mode === "hold") {
          yield { type: "thinking_started" };
          await new Promise<void>((resolve) => {
            releaseFirstStream = resolve;
          });
          yield { type: "content_delta", text: "First done." };
          yield {
            type: "completed",
            content: "First done.",
            reasoningContent: "private",
            toolCalls: [],
            finishReason: "stop",
            usage: {
              promptTokens: 1_000_000,
              cachedTokens: 0,
              completionTokens: 100_000,
              reasoningTokens: 0,
              totalTokens: 1_100_000,
            },
          };
          return;
        }
        if (mode === "length_empty") {
          yield {
            type: "completed",
            content: null,
            reasoningContent: null,
            toolCalls: [],
            finishReason: "length",
            usage: {
              promptTokens: 1_000,
              cachedTokens: 0,
              completionTokens: 5_000,
              reasoningTokens: 5_000,
              totalTokens: 6_000,
            },
          };
          return;
        }
        if (mode === "error_500") {
          throw new LithosAiError({
            message: "upstream boom",
            kind: "upstream_server_error",
            httpStatus: 500,
            retryable: true,
          });
        }
        if (mode === "error_402") {
          throw new LithosAiError({
            message: "insufficient account credit",
            kind: "insufficient_quota",
            httpStatus: 402,
            retryable: false,
            errorCode: "insufficient_quota",
          });
        }
        yield { type: "content_delta", text: "Back online." };
        yield {
          type: "completed",
          content: "Back online.",
          reasoningContent: null,
          toolCalls: [],
          finishReason: "stop",
          usage: {
            promptTokens: 100,
            cachedTokens: 0,
            completionTokens: 50,
            reasoningTokens: 0,
            totalTokens: 150,
          },
        };
      },
      async completeJson() {
        throw new Error("unused");
      },
    };

    const makeDeps = (auth: AuthPort) => ({
      auth,
      db: app.db,
      model,
      clock,
      quotaConfig: cfg,
      hasActiveTestAttempt: async () => false,
      resolveLessonContext: async () => makeLessonContext(),
      resolveTestDebriefContext: async () => null,
    });

    const postMsg = (userId: string, text: string) =>
      handleTutorMessagePost(
        new NextRequest("http://localhost/api/tutor/messages", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scopeType: "lesson", lessonId: "lesson-1-1", message: text }),
        }),
        makeDeps(fakeAuth(userId)),
      );

    // 1. Start first stream (held open) -> second concurrent request fails closed with 409 + Retry-After: 5.
    const res1 = await postMsg("user_int_1", "hello 1");
    expect(res1.status).toBe(200);
    const readerPromise = readAllText(res1);

    const resConcurrent = await postMsg("user_int_1", "hello concurrent");
    expect(resConcurrent.status).toBe(409);
    expect(resConcurrent.headers.get("retry-after")).toBe("5");
    expect(await resConcurrent.json()).toMatchObject({ error: "active_stream_exists" });

    // Finish first stream and confirm lease released + global spend recorded ($6 + $3 = $9).
    releaseFirstStream();
    const sse1 = await readerPromise;
    expect(sse1).toContain("First done.");

    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_int_1",
      emailVerifiedAt: clock.now(),
    });
    const leasesAfter = await withLearnerTx(app.db, learner.learnerId, (tx) =>
      tx.select().from(learnerActiveStreams),
    );
    expect(leasesAfter).toHaveLength(0);

    const [spend] = await app.db.select().from(globalDailyAiSpend);
    expect(spend?.totalMicroUsd).toBe(9_000_000n);

    // 2. length_truncated_empty refunds turn quota automatically!
    mode = "length_empty";
    const resEmpty = await postMsg("user_int_1", "empty length");
    expect(resEmpty.status).toBe(200);
    const sseEmpty = await readAllText(resEmpty);
    expect(sseEmpty).toContain("length_truncated_empty");
    expect(sseEmpty.toLowerCase()).toContain("refunded");

    // 3. Upstream 500 error also refunds turn quota automatically!
    mode = "error_500";
    const res500 = await postMsg("user_int_1", "boom");
    expect(res500.status).toBe(200);
    await readAllText(res500);

    const usageAfterRefunds = await withLearnerTx(app.db, learner.learnerId, (tx) =>
      tx.select().from(learnerDailyUsage),
    );
    // Only turn 1 counts; empty-length and 500 were both refunded!
    expect(usageAfterRefunds[0]?.tutorTurns).toBe(1);

    const turnEvents = await withLearnerTx(app.db, learner.learnerId, (tx) =>
      tx.select().from(learnerTurnEvents),
    );
    expect(turnEvents.filter((e) => e.refunded)).toHaveLength(2);

    // 4. LithosAI 402 latches global breaker immediately (0 retries), refunds turn, and blocks next call with 503!
    mode = "error_402";
    const callsBefore402 = modelCalls;
    const res402 = await postMsg("user_int_1", "billing fail");
    expect(res402.status).toBe(200);
    const sse402 = await readAllText(res402);
    expect(sse402).toContain("lithosai_billing_latched");
    expect(modelCalls).toBe(callsBefore402 + 1); // ZERO retries!

    const resBlocked = await postMsg("user_int_1", "should not reach model");
    expect(resBlocked.status).toBe(503);
    expect(resBlocked.headers.get("retry-after")).toBeTruthy();
    expect(await resBlocked.json()).toMatchObject({ error: "lithosai_billing_latched" });
    expect(modelCalls).toBe(callsBefore402 + 1); // Model never called again!

    // GET /api/tutor/sessions reports paused AI status for calm UI banners.
    const sessRes = await handleTutorSessionGet(
      new NextRequest("http://localhost/api/tutor/sessions?scopeType=lesson&lessonId=lesson-1-1"),
      makeDeps(fakeAuth("user_int_1")),
    );
    const sessJson = (await sessRes.json()) as { aiStatus?: { state: string; reason: string } };
    expect(sessJson.aiStatus).toMatchObject({
      state: "paused",
      reason: "billing_paused",
    });

    // 5. Admin reset API: 401 unauth, 403 non-operator, 200 operator!
    const unauthReset = await handleAdminBreakerResetPost(
      new NextRequest("http://localhost/api/admin/circuit-breakers/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ breakerKey: "lithosai_billing_402" }),
      }),
      { auth: fakeAuth(null), db: app.db, clock, quotaConfig: cfg },
    );
    expect(unauthReset.status).toBe(401);

    const forbiddenReset = await handleAdminBreakerResetPost(
      new NextRequest("http://localhost/api/admin/circuit-breakers/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ breakerKey: "lithosai_billing_402" }),
      }),
      { auth: fakeAuth("user_int_1"), db: app.db, clock, quotaConfig: cfg },
    );
    expect(forbiddenReset.status).toBe(403);

    const listRes = await handleAdminBreakersGet({
      auth: fakeAuth("user_int_op"),
      db: app.db,
      clock,
      quotaConfig: cfg,
    });
    expect(listRes.status).toBe(200);

    const opReset = await handleAdminBreakerResetPost(
      new NextRequest("http://localhost/api/admin/circuit-breakers/reset", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ breakerKey: "lithosai_billing_402" }),
      }),
      { auth: fakeAuth("user_int_op"), db: app.db, clock, quotaConfig: cfg },
    );
    expect(opReset.status).toBe(200);

    // Tutor resumes immediately after operator reset!
    mode = "ok";
    const resRecovered = await postMsg("user_int_1", "recovered");
    expect(resRecovered.status).toBe(200);
    expect(await readAllText(resRecovered)).toContain("Back online.");
  });

  it("falls back to local Hybrid RAG when Parallel 40/day quota is exceeded without calling upstream or tripping breaker", async () => {
    const clock = new VirtualClock(new Date("2026-12-22T15:00:00.000Z"));
    let searchCalls = 0;
    const searchPort: SearchPort = {
      async searchOfficialDocs() {
        searchCalls += 1;
        return { results: [], httpStatus: 200, latencyMs: 1 };
      },
      async readDocPages() {
        searchCalls += 1;
        return { results: [], errors: [], httpStatus: 200, latencyMs: 1 };
      },
    };

    const exec = createTurnSearchExecutor({
      searchPort,
      clock,
      sessionId: "sess-1",
      admitLiveCall: async () => ({
        allowed: false,
        reason: "daily_quota_exceeded",
        message:
          "Daily live official-docs search limit reached — grounded in local Hybrid RAG. Resets at 00:00 UTC.",
      }),
    });

    const outcome = await exec.execute(
      "search_official_docs",
      JSON.stringify({ objective: "stop reasons", search_queries: ["stop_reason"] }),
    );
    expect(outcome.ok).toBe(false);
    expect(outcome.degraded).toBe(true);
    expect(outcome.errorCode).toBe("live_search_quota_exceeded");
    expect(searchCalls).toBe(0);
    expect(exec.getFallbackNotice()?.scope).toBe("live_search");
    expect(exec.getFallbackNotice()?.message).toContain("Hybrid RAG");
  });

  it("skips excess daily extractions and soft_shed extractions cleanly with ZERO pg-boss DLQ pollution, and latches 402 from worker", async () => {
    const clock = new VirtualClock(new Date("2026-12-22T15:00:00.000Z"));
    const cfg = parseQuotaConfig({
      GLOBAL_DAILY_AI_BUDGET_USD: "25",
      LEARNER_EXTRACTION_DAILY_LIMIT: "20",
    });
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_worker_quota",
      emailVerifiedAt: clock.now(),
    });

    // Helper to create a closed Tutor session with >=2 user turns so extraction isn't skipped for turn count.
    const seedClosedSession = async () =>
      withLearnerTx(app.db, learner.learnerId, async (tx) => {
        const [sess] = await tx
          .insert(tutorSessions)
          .values({
            learnerId: learner.learnerId,
            scopeType: "lesson",
            lessonId: "lesson-1-1",
            status: "closed",
            frozenMemorySnapshot: "snap",
            learnerTurnCount: 2,
            extractionStatus: "pending",
            closedAt: clock.now(),
          })
          .returning();
        if (!sess) throw new Error("seed session failed");
        await tx.insert(tutorMessages).values([
          {
            learnerId: learner.learnerId,
            tutorSessionId: sess.tutorSessionId,
            seq: 1,
            role: "user",
            content: "Why stop_reason?",
          },
          {
            learnerId: learner.learnerId,
            tutorSessionId: sess.tutorSessionId,
            seq: 2,
            role: "assistant",
            content: "Check stop_reason.",
          },
          {
            learnerId: learner.learnerId,
            tutorSessionId: sess.tutorSessionId,
            seq: 3,
            role: "user",
            content: "And tool_result bundling?",
          },
          {
            learnerId: learner.learnerId,
            tutorSessionId: sess.tutorSessionId,
            seq: 4,
            role: "assistant",
            content: "Bundle all tool_result blocks in one user message.",
          },
        ]);
        return sess.tutorSessionId;
      });

    // Pre-seed 20 extractions used today.
    await withLearnerTx(app.db, learner.learnerId, async (tx) => {
      await tx.insert(learnerDailyUsage).values({
        learnerId: learner.learnerId,
        utcDate: "2026-12-22",
        tutorTurns: 0,
        parallelCalls: 0,
        extractionsCount: 20,
      });
    });

    const sessionOverCap = await seedClosedSession();
    const sessionSoftShed = await seedClosedSession();
    const session402 = await seedClosedSession();

    let modelCalls = 0;
    const worker = await startMemoryWorker({
      databaseUrl: pg.appUrl,
      db: app.db,
      quotaConfig: cfg,
      model: {
        streamCompletion() {
          throw new Error("unused");
        },
        async completeJson() {
          modelCalls += 1;
          throw new LithosAiError({
            message: "balance depleted",
            kind: "insufficient_quota",
            httpStatus: 402,
            retryable: false,
            errorCode: "insufficient_quota",
          });
        },
      },
      embeddingPort: null,
      clock,
      pollingIntervalSeconds: 0.5,
      registerSchedules: false,
      localConcurrency: 1,
    });

    const boss = new PgBoss({
      connectionString: pg.appUrl,
      schema: "pgboss",
      createSchema: false,
      supervise: false,
      schedule: false,
      registerInstance: false,
    });
    await boss.start();

    try {
      // 1. Over 20/day cap -> enqueue into real pg-boss queue -> skipped cleanly, 0 DLQ!
      await withLearnerTx(app.db, learner.learnerId, async (tx) => {
        await enqueueSessionExtractionTx(boss, tx, {
          learnerId: learner.learnerId,
          tutorSessionId: sessionOverCap,
          reason: "explicit_close",
        });
      });

      const pollStatus = async (sid: string) =>
        withLearnerTx(app.db, learner.learnerId, async (tx) => {
          const [row] = await tx
            .select({
              status: tutorSessions.extractionStatus,
              reason: tutorSessions.extractionSkipReason,
            })
            .from(tutorSessions)
            .where(eq(tutorSessions.tutorSessionId, sid));
          return row;
        });

      await expect
        .poll(async () => (await pollStatus(sessionOverCap))?.status, { timeout: 10_000 })
        .toBe("skipped");
      expect((await pollStatus(sessionOverCap))?.reason).toBe("daily_quota_exceeded");
      expect(modelCalls).toBe(0);

      // 2. 80% global budget soft_shed -> skipped cleanly as deferred, 0 DLQ!
      await recordGlobalAiSpend(app.db, {
        provider: "lithosai",
        costMicroUsd: usdToMicroUsd(20),
        config: cfg,
        now: clock.now(),
      });
      await withLearnerTx(app.db, learner.learnerId, async (tx) => {
        await enqueueSessionExtractionTx(boss, tx, {
          learnerId: learner.learnerId,
          tutorSessionId: sessionSoftShed,
          reason: "explicit_close",
        });
      });
      await expect
        .poll(async () => (await pollStatus(sessionSoftShed))?.status, { timeout: 10_000 })
        .toBe("skipped");
      expect((await pollStatus(sessionSoftShed))?.reason).toBe("global_ai_soft_shed");
      expect(modelCalls).toBe(0);

      // 3. Direct runSessionExtraction hitting 402 -> latches lithosai_billing_402 immediately, 0 retries!
      await admin.db
        .update(systemCircuitBreakers)
        .set({ state: "closed", meta: {} })
        .where(eq(systemCircuitBreakers.breakerKey, "global_ai_daily"));
      await admin.db.execute(sql`TRUNCATE TABLE global_daily_ai_spend`);
      await withLearnerTx(app.db, learner.learnerId, async (tx) => {
        await tx
          .update(learnerDailyUsage)
          .set({ extractionsCount: 0 })
          .where(eq(learnerDailyUsage.learnerId, learner.learnerId));
      });

      const out402 = await runSessionExtraction(
        {
          db: app.db,
          model: {
            streamCompletion() {
              throw new Error("unused");
            },
            async completeJson() {
              modelCalls += 1;
              throw new LithosAiError({
                message: "no credit",
                kind: "insufficient_quota",
                httpStatus: 402,
                retryable: false,
                errorCode: "insufficient_quota",
              });
            },
          },
          embeddingPort: null,
          clock,
          quotaConfig: cfg,
        },
        { learnerId: learner.learnerId, tutorSessionId: session402, markFailedOnError: true },
      );
      expect(out402).toEqual({ status: "skipped", reason: "lithosai_billing_latched" });
      expect(modelCalls).toBe(1);
      const [latch] = await app.db
        .select()
        .from(systemCircuitBreakers)
        .where(eq(systemCircuitBreakers.breakerKey, "lithosai_billing_402"));
      expect(latch?.state).toBe("open");

      // Zero jobs in pg-boss DLQ!
      const dlqCount = await admin.db.execute<{ count: string }>(
        sql`SELECT COUNT(*)::text AS count FROM pgboss.job WHERE name = ${EXTRACTION_DLQ}`,
      );
      expect(dlqCount.rows[0]?.count).toBe("0");

      // Sanity check extraction queue has no failed jobs from quota skips.
      const failedCount = await admin.db.execute<{ count: string }>(
        sql`SELECT COUNT(*)::text AS count FROM pgboss.job WHERE name = ${EXTRACTION_QUEUE} AND state = 'failed'`,
      );
      expect(failedCount.rows[0]?.count).toBe("0");
    } finally {
      await boss.stop({ graceful: false }).catch(() => {});
      await worker.stop();
    }
  });
});
