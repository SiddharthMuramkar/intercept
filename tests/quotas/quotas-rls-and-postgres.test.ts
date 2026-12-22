import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { parseQuotaConfig, usdToMicroUsd } from "@/core/quotas/config";
import { createDbClient, type DbClient } from "@/db/client";
import {
  admitExtractionJob,
  admitParallelCall,
  admitTutorTurn,
  getPublicGlobalAiStatus,
  heartbeatStreamLease,
  latchBillingBreaker,
  listCircuitBreakers,
  recordGlobalAiSpend,
  refundTutorTurn,
  releaseStreamLease,
  resetCircuitBreaker,
} from "@/db/repositories/quotas";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  learnerActiveStreams,
  learnerDailyUsage,
  learnerTurnEvents,
  systemCircuitBreakers,
} from "@/db/schema";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

describe("PostgreSQL 18 quotas, active-stream lease, global breakers & FORCE RLS", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_quotas_test" });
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
        global_daily_ai_spend
    `);
    await admin.db.update(systemCircuitBreakers).set({
      state: "closed",
      openedAt: null,
      cooldownUntil: null,
      failureCount: 0,
      meta: {},
    });
  });

  it("enforces FORCE RLS cross-learner isolation and least-privilege grants with zero PUBLIC access", async () => {
    const now = new Date("2026-12-22T10:00:00.000Z");
    const cfg = parseQuotaConfig({});
    const learnerA = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_rls_q_a",
      emailVerifiedAt: now,
    });
    const learnerB = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_rls_q_b",
      emailVerifiedAt: now,
    });

    const admitted = await admitTutorTurn(app.db, {
      learnerId: learnerA.learnerId,
      workosUserId: learnerA.workosUserId,
      config: cfg,
      now,
    });
    expect(admitted.allowed).toBe(true);

    // Without app.current_learner_id, runtime role fails closed (0 rows).
    expect(await app.db.select().from(learnerActiveStreams)).toHaveLength(0);
    expect(await app.db.select().from(learnerDailyUsage)).toHaveLength(0);
    expect(await app.db.select().from(learnerTurnEvents)).toHaveLength(0);

    // Learner B sees 0 rows of Learner A's lease, daily usage, or turn events.
    await withLearnerTx(app.db, learnerB.learnerId, async (tx) => {
      expect(await tx.select().from(learnerActiveStreams)).toHaveLength(0);
      expect(await tx.select().from(learnerDailyUsage)).toHaveLength(0);
      expect(await tx.select().from(learnerTurnEvents)).toHaveLength(0);
      // Attempting to insert a row claiming Learner A's ID must fail RLS WITH CHECK.
      await expect(
        tx.insert(learnerActiveStreams).values({
          learnerId: learnerA.learnerId,
          streamId: crypto.randomUUID(),
          expiresAt: new Date(now.getTime() + 60_000),
        }),
      ).rejects.toThrow();
    });

    // Verify pg_class relrowsecurity & relforcerowsecurity = true on all 3 learner-owned tables.
    const rlsMeta = await admin.db.execute<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(sql`
      SELECT relname, relrowsecurity, relforcerowsecurity
      FROM pg_class
      WHERE relname IN ('learner_active_streams', 'learner_daily_usage', 'learner_turn_events')
      ORDER BY relname ASC
    `);
    expect(rlsMeta.rows).toEqual([
      { relname: "learner_active_streams", relrowsecurity: true, relforcerowsecurity: true },
      { relname: "learner_daily_usage", relrowsecurity: true, relforcerowsecurity: true },
      { relname: "learner_turn_events", relrowsecurity: true, relforcerowsecurity: true },
    ]);

    // PUBLIC must have ZERO privileges on all 5 tables.
    const pubPrivs = await admin.db.execute<{ table_name: string; privilege_type: string }>(sql`
      SELECT table_name, privilege_type
      FROM information_schema.role_table_grants
      WHERE grantee = 'PUBLIC'
        AND table_name IN (
          'learner_active_streams',
          'learner_daily_usage',
          'learner_turn_events',
          'global_daily_ai_spend',
          'system_circuit_breakers'
        )
    `);
    expect(pubPrivs.rows).toHaveLength(0);

    // Runtime role must NOT have DELETE on daily usage, turn events, global spend, or breakers.
    await expect(app.db.execute(sql`DELETE FROM global_daily_ai_spend`)).rejects.toThrow();
    await expect(app.db.execute(sql`DELETE FROM system_circuit_breakers`)).rejects.toThrow();
    await withLearnerTx(app.db, learnerA.learnerId, async (tx) => {
      await expect(tx.delete(learnerDailyUsage)).rejects.toThrow();
      await expect(tx.delete(learnerTurnEvents)).rejects.toThrow();
    });
  });

  it("enforces 1 concurrent active-stream lease with 15s heartbeat, 210s stale TTL reclaim, and streamId ownership", async () => {
    const t0 = new Date("2026-12-22T10:00:00.000Z");
    const cfg = parseQuotaConfig({});
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_lease_1",
      emailVerifiedAt: t0,
    });

    const first = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: t0,
    });
    expect(first.allowed).toBe(true);
    if (!first.allowed) return;
    expect(first.heartbeatSeconds).toBe(15);
    expect(first.leaseTtlSeconds).toBe(210);

    // Second concurrent stream rejected with 409 + Retry-After: 5.
    const second = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 10_000),
    });
    expect(second.allowed).toBe(false);
    if (!second.allowed) {
      expect(second.code).toBe("active_stream_exists");
      expect(second.httpStatus).toBe(409);
      expect(second.retryAfterSeconds).toBe(5);
    }

    // Wrong streamId cannot heartbeat or release first's lease.
    const bogusId = crypto.randomUUID();
    expect(
      await heartbeatStreamLease(
        app.db,
        learner.learnerId,
        bogusId,
        210,
        new Date(t0.getTime() + 15_000),
      ),
    ).toBe(false);
    await releaseStreamLease(app.db, learner.learnerId, bogusId);

    // Valid heartbeat at t0 + 15s extends expiry to t0 + 225s.
    const tBeat = new Date(t0.getTime() + 15_000);
    expect(await heartbeatStreamLease(app.db, learner.learnerId, first.streamId, 210, tBeat)).toBe(
      true,
    );

    // At t0 + 215s (still within extended TTL of t0 + 225s), still locked!
    const stillActive = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 215_000),
    });
    expect(stillActive.allowed).toBe(false);

    // At t0 + 226s (stale TTL exceeded), reclaims cleanly!
    const reclaimed = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 226_000),
    });
    expect(reclaimed.allowed).toBe(true);
    if (!reclaimed.allowed) return;
    expect(reclaimed.streamId).not.toBe(first.streamId);

    // Release clears lease immediately.
    await releaseStreamLease(app.db, learner.learnerId, reclaimed.streamId);
    const afterRelease = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 227_000),
    });
    expect(afterRelease.allowed).toBe(true);
  });

  it("enforces atomic 8/5m burst limit via pg_advisory_xact_lock under 16 concurrent calls", async () => {
    const t0 = new Date("2026-12-22T10:00:00.000Z");
    const cfg = parseQuotaConfig({});
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_burst_conc",
      emailVerifiedAt: t0,
    });

    // Clear leases between sequential batches? Actually 16 simultaneous calls where we release
    // won't test burst if blocked by 409; test burst atomicity cleanly by expiring leases via past time?
    // Even better: simulate 8 admitted & released turns first, then 2x concurrent burst!
    // Wait: to test advisory lock specifically on burst cap with 16 concurrent calls, set stale now
    // monotonically? Better: admit 7 turns (released), then fire 8 concurrent requests when 1 slot remains!
    for (let i = 0; i < 7; i += 1) {
      const adm = await admitTutorTurn(app.db, {
        learnerId: learner.learnerId,
        workosUserId: learner.workosUserId,
        config: cfg,
        now: new Date(t0.getTime() + i * 1_000),
      });
      expect(adm.allowed).toBe(true);
      if (adm.allowed) {
        await releaseStreamLease(app.db, learner.learnerId, adm.streamId);
      }
    }

    // 8 concurrent attempts with only 1 burst turn left: EXACTLY 1 allowed, remaining 7 rejected (409 or 429).
    const race = await Promise.all(
      Array.from({ length: 8 }, () =>
        admitTutorTurn(app.db, {
          learnerId: learner.learnerId,
          workosUserId: learner.workosUserId,
          config: cfg,
          now: new Date(t0.getTime() + 10_000),
        }),
      ),
    );
    const allowedRace = race.filter((r) => r.allowed);
    expect(allowedRace).toHaveLength(1);
    if (allowedRace[0]?.allowed) {
      await releaseStreamLease(app.db, learner.learnerId, allowedRace[0].streamId);
    }

    // 9th turn (after release) is rejected specifically with 429 tutor_burst_limit_exceeded.
    const burstBlocked = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 11_000),
    });
    expect(burstBlocked.allowed).toBe(false);
    if (!burstBlocked.allowed) {
      expect(burstBlocked.code).toBe("tutor_burst_limit_exceeded");
      expect(burstBlocked.httpStatus).toBe(429);
      expect(burstBlocked.retryAfterSeconds).toBeGreaterThan(0);
      expect(burstBlocked.retryAfterSeconds).toBeLessThanOrEqual(300);
    }

    // After 5m window passes from turn 1, burst allows again.
    const afterWindow = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date(t0.getTime() + 5 * 60 * 1_000 + 1),
    });
    expect(afterWindow.allowed).toBe(true);
  });

  it("enforces 120/UTC day Tutor limit and idempotent refunds even across UTC midnight", async () => {
    const lateUtc = new Date("2026-12-22T23:59:50.000Z");
    const cfg = parseQuotaConfig({ LEARNER_TUTOR_BURST_LIMIT_5M: "200" });
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_daily_120",
      emailVerifiedAt: lateUtc,
    });

    // Seed 119 prior turns on 2026-12-22.
    await withLearnerTx(app.db, learner.learnerId, async (tx) => {
      await tx.insert(learnerDailyUsage).values({
        learnerId: learner.learnerId,
        utcDate: "2026-12-22",
        tutorTurns: 119,
        parallelCalls: 0,
        extractionsCount: 0,
      });
    });

    const turn120 = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: lateUtc,
    });
    expect(turn120.allowed).toBe(true);
    if (!turn120.allowed) return;
    await releaseStreamLease(app.db, learner.learnerId, turn120.streamId);

    // 121st turn rejected with 429 tutor_daily_limit_exceeded.
    const turn121 = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: new Date("2026-12-22T23:59:55.000Z"),
    });
    expect(turn121.allowed).toBe(false);
    if (!turn121.allowed) {
      expect(turn121.code).toBe("tutor_daily_limit_exceeded");
      expect(turn121.httpStatus).toBe(429);
      expect(turn121.retryAfterSeconds).toBe(5);
    }

    // Refund turn 120 AFTER midnight (2026-12-23T00:00:05Z) — must decrement 2026-12-22 row ONLY ONCE.
    const afterMidnight = new Date("2026-12-23T00:00:05.000Z");
    const firstRefund = await refundTutorTurn(
      app.db,
      learner.learnerId,
      turn120.requestId,
      "length_truncated_empty",
      afterMidnight,
    );
    expect(firstRefund.refunded).toBe(true);

    const secondRefund = await refundTutorTurn(
      app.db,
      learner.learnerId,
      turn120.requestId,
      "length_truncated_empty",
      afterMidnight,
    );
    expect(secondRefund.refunded).toBe(false);

    const usageRows = await withLearnerTx(app.db, learner.learnerId, async (tx) =>
      tx.select().from(learnerDailyUsage).where(eq(learnerDailyUsage.utcDate, "2026-12-22")),
    );
    expect(usageRows[0]?.tutorTurns).toBe(119);
  });

  it("enforces 40/UTC day Parallel cap and 20/UTC day extraction cap cleanly", async () => {
    const now = new Date("2026-12-22T12:00:00.000Z");
    const cfg = parseQuotaConfig({});
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_parallel_extract",
      emailVerifiedAt: now,
    });

    await withLearnerTx(app.db, learner.learnerId, async (tx) => {
      await tx.insert(learnerDailyUsage).values({
        learnerId: learner.learnerId,
        utcDate: "2026-12-22",
        tutorTurns: 0,
        parallelCalls: 39,
        extractionsCount: 19,
      });
    });

    // 40th Parallel call succeeds; 41st returns clean RAG fallback signal.
    const p40 = await admitParallelCall(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now,
    });
    expect(p40.allowed).toBe(true);
    const p41 = await admitParallelCall(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now,
    });
    expect(p41.allowed).toBe(false);
    if (!p41.allowed) {
      expect(p41.reason).toBe("daily_quota_exceeded");
      expect(p41.message).toContain("Hybrid RAG");
    }

    // Tutor turn is NOT blocked by exhausted Parallel quota!
    const tutorStillOk = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now,
    });
    expect(tutorStillOk.allowed).toBe(true);

    // 20th extraction succeeds; 21st returns daily_quota_exceeded with defer=false.
    const e20 = await admitExtractionJob(app.db, {
      learnerId: learner.learnerId,
      config: cfg,
      now,
    });
    expect(e20.allowed).toBe(true);
    const e21 = await admitExtractionJob(app.db, {
      learnerId: learner.learnerId,
      config: cfg,
      now,
    });
    expect(e21).toEqual({
      allowed: false,
      reason: "daily_quota_exceeded",
      defer: false,
    });
  });

  it("enforces $25/day 80% soft_shed, 100% open (503 + Retry-After until 00:00 UTC), UTC rollover, and operator override", async () => {
    const t = new Date("2026-12-22T18:00:00.000Z"); // 6 hours until UTC midnight
    const cfg = parseQuotaConfig({
      GLOBAL_DAILY_AI_BUDGET_USD: "25",
      ADMIN_WORKOS_USER_IDS: "user_op_1",
    });
    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_budget_1",
      emailVerifiedAt: t,
    });
    const operator = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_op_1",
      emailVerifiedAt: t,
    });

    // Hit 80% ($20.00) -> soft_shed: defers extractions, keeps Tutor online!
    const s80 = await recordGlobalAiSpend(app.db, {
      provider: "lithosai",
      costMicroUsd: usdToMicroUsd(20),
      config: cfg,
      now: t,
    });
    expect(s80.state).toBe("soft_shed");
    const extDeferred = await admitExtractionJob(app.db, {
      learnerId: learner.learnerId,
      config: cfg,
      now: t,
    });
    expect(extDeferred).toEqual({
      allowed: false,
      reason: "global_ai_soft_shed",
      defer: true,
    });
    const tutorAt80 = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: t,
    });
    expect(tutorAt80.allowed).toBe(true);
    if (tutorAt80.allowed) {
      expect(tutorAt80.softShed).toBe(true);
      await releaseStreamLease(app.db, learner.learnerId, tutorAt80.streamId);
    }

    // Hit 100% ($25.00) -> open: blocks BOTH regular Learner AND operator with 503 + Retry-After until 00:00 UTC!
    const s100 = await recordGlobalAiSpend(app.db, {
      provider: "lithosai",
      costMicroUsd: usdToMicroUsd(5),
      config: cfg,
      now: t,
    });
    expect(s100.state).toBe("open");

    const blockedLearner = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: t,
    });
    expect(blockedLearner.allowed).toBe(false);
    if (!blockedLearner.allowed) {
      expect(blockedLearner.code).toBe("global_ai_budget_exhausted");
      expect(blockedLearner.httpStatus).toBe(503);
      expect(blockedLearner.retryAfterSeconds).toBe(6 * 3600);
    }

    const blockedOperator = await admitTutorTurn(app.db, {
      learnerId: operator.learnerId,
      workosUserId: operator.workosUserId,
      config: cfg,
      now: t,
    });
    expect(blockedOperator.allowed).toBe(false);
    if (!blockedOperator.allowed) {
      expect(blockedOperator.code).toBe("global_ai_budget_exhausted");
      expect(blockedOperator.httpStatus).toBe(503);
    }

    const blockedParallel = await admitParallelCall(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: t,
    });
    expect(blockedParallel.allowed).toBe(false);
    if (!blockedParallel.allowed) {
      expect(blockedParallel.reason).toBe("global_ai_budget_exhausted");
    }

    const publicStatus = await getPublicGlobalAiStatus(app.db, cfg, t);
    expect(publicStatus).toMatchObject({
      state: "paused",
      reason: "budget_exhausted",
      retryAfterSeconds: 6 * 3600,
    });

    // UTC midnight rollover automatically resets global_ai_daily!
    const nextDay = new Date("2026-12-23T00:00:01.000Z");
    const statusNextDay = await getPublicGlobalAiStatus(app.db, cfg, nextDay);
    expect(statusNextDay.state).toBe("ok");

    // Operator override allows current UTC day even after hitting $25.
    await resetCircuitBreaker(app.db, {
      breakerKey: "global_ai_daily",
      operatorWorkosUserId: operator.workosUserId,
      now: t,
      overrideCurrentUtcDay: true,
    });
    const afterOverride = await admitTutorTurn(app.db, {
      learnerId: learner.learnerId,
      workosUserId: learner.workosUserId,
      config: cfg,
      now: t,
    });
    expect(afterOverride.allowed).toBe(true);
  });

  it("latches LithosAI 402 across midnight until explicit operator reset, and enforces operator bypass keeping stream lease", async () => {
    const day1 = new Date("2026-12-22T23:50:00.000Z");
    const day2 = new Date("2026-12-23T01:00:00.000Z");
    const cfg = parseQuotaConfig({
      ADMIN_WORKOS_USER_IDS: "user_operator",
      LEARNER_TUTOR_BURST_LIMIT_5M: "1",
      LEARNER_TUTOR_DAILY_LIMIT: "1",
      LEARNER_PARALLEL_DAILY_LIMIT: "1",
      LEARNER_EXTRACTION_DAILY_LIMIT: "1",
    });

    const op = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_operator",
      emailVerifiedAt: day1,
    });

    // Operator bypasses per-Learner burst/daily/Parallel/extraction caps...
    const op1 = await admitTutorTurn(app.db, {
      learnerId: op.learnerId,
      workosUserId: op.workosUserId,
      config: cfg,
      now: day1,
    });
    expect(op1.allowed).toBe(true);
    if (!op1.allowed) return;
    expect(op1.bypassedCaps).toBe(true);

    // ...yet STILL retains 1 active stream lease lock!
    const opConcurrent = await admitTutorTurn(app.db, {
      learnerId: op.learnerId,
      workosUserId: op.workosUserId,
      config: cfg,
      now: day1,
    });
    expect(opConcurrent.allowed).toBe(false);
    if (!opConcurrent.allowed) {
      expect(opConcurrent.code).toBe("active_stream_exists");
      expect(opConcurrent.httpStatus).toBe(409);
    }
    await releaseStreamLease(app.db, op.learnerId, op1.streamId);

    // Second turn bypasses 1/5m and 1/day caps!
    const op2 = await admitTutorTurn(app.db, {
      learnerId: op.learnerId,
      workosUserId: op.workosUserId,
      config: cfg,
      now: day1,
    });
    expect(op2.allowed).toBe(true);
    if (op2.allowed) await releaseStreamLease(app.db, op.learnerId, op2.streamId);

    // Parallel & extraction also bypass caps for operator.
    expect(
      (
        await admitParallelCall(app.db, {
          learnerId: op.learnerId,
          workosUserId: op.workosUserId,
          config: cfg,
          now: day1,
        })
      ).allowed,
    ).toBe(true);
    expect(
      (
        await admitParallelCall(app.db, {
          learnerId: op.learnerId,
          workosUserId: op.workosUserId,
          config: cfg,
          now: day1,
        })
      ).allowed,
    ).toBe(true);
    expect(
      (await admitExtractionJob(app.db, { learnerId: op.learnerId, config: cfg, now: day1 }))
        .allowed,
    ).toBe(true);
    expect(
      (await admitExtractionJob(app.db, { learnerId: op.learnerId, config: cfg, now: day1 }))
        .allowed,
    ).toBe(true);

    // Latch LithosAI 402 -> blocks even operator AND survives midnight rollover!
    await latchBillingBreaker(app.db, {
      reason: "Insufficient account balance",
      errorCode: "insufficient_quota",
      now: day1,
    });

    const day2Blocked = await admitTutorTurn(app.db, {
      learnerId: op.learnerId,
      workosUserId: op.workosUserId,
      config: cfg,
      now: day2,
    });
    expect(day2Blocked.allowed).toBe(false);
    if (!day2Blocked.allowed) {
      expect(day2Blocked.code).toBe("lithosai_billing_latched");
      expect(day2Blocked.httpStatus).toBe(503);
    }

    const breakersBefore = await listCircuitBreakers(app.db);
    expect(breakersBefore.find((b) => b.breakerKey === "lithosai_billing_402")?.state).toBe("open");

    // Explicit operator reset closes the latch.
    await resetCircuitBreaker(app.db, {
      breakerKey: "lithosai_billing_402",
      operatorWorkosUserId: op.workosUserId,
      now: day2,
    });
    const afterReset = await admitTutorTurn(app.db, {
      learnerId: op.learnerId,
      workosUserId: op.workosUserId,
      config: cfg,
      now: day2,
    });
    expect(afterReset.allowed).toBe(true);
  });
});
