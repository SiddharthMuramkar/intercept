import { and, asc, eq, gt, sql } from "drizzle-orm";
import {
  computeGlobalBudgetState,
  formatUtcDate,
  isOperatorWorkosUserId,
  nextUtcMidnightDate,
  nextUtcMidnightIso,
  STREAM_LEASE_RETRY_AFTER_SECONDS,
  secondsUntilNextUtcMidnight,
  TUTOR_BURST_WINDOW_MS,
  usdToMicroUsd,
} from "@/core/quotas/config";
import type {
  BreakerKey,
  BreakerSnapshot,
  BreakerState,
  ExtractionAdmissionResult,
  GlobalAiStatusSummary,
  GlobalBudgetState,
  ParallelAdmissionResult,
  QuotaConfig,
  ResettableBreakerKey,
  TutorAdmissionResult,
} from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  globalDailyAiSpend,
  learnerActiveStreams,
  learnerDailyUsage,
  learners,
  learnerTurnEvents,
  systemCircuitBreakers,
} from "@/db/schema";

interface GlobalBreakerEvaluation {
  readonly blockingReason:
    | "lithosai_billing_latched"
    | "tutor_manual_pause"
    | "global_ai_budget_exhausted"
    | null;
  readonly budgetState: GlobalBudgetState;
  readonly spendMicroUsd: bigint;
  readonly budgetMicroUsd: bigint;
  readonly overriddenToday: boolean;
}

function asMetaRecord(raw: unknown): Record<string, unknown> {
  if (raw !== null && typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  return {};
}

function toBreakerSnapshot(row: typeof systemCircuitBreakers.$inferSelect): BreakerSnapshot {
  return {
    breakerKey: row.breakerKey as BreakerKey,
    state: row.state as BreakerState,
    openedAt: row.openedAt ? row.openedAt.toISOString() : null,
    cooldownUntil: row.cooldownUntil ? row.cooldownUntil.toISOString() : null,
    failureCount: row.failureCount,
    meta: asMetaRecord(row.meta),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function lockLearnerQuotaTx(tx: AppTransaction, learnerId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`intercept:quota:${learnerId}`}, 0))`,
  );
}

async function evaluateGlobalBreakersTx(
  tx: AppTransaction | AppDb,
  utcDate: string,
  config: QuotaConfig,
): Promise<GlobalBreakerEvaluation> {
  const breakerRows = await tx.select().from(systemCircuitBreakers);
  const byKey = new Map(breakerRows.map((row) => [row.breakerKey, row] as const));

  const [spendRow] = await tx
    .select()
    .from(globalDailyAiSpend)
    .where(eq(globalDailyAiSpend.utcDate, utcDate))
    .limit(1);

  const spendMicroUsd = spendRow?.totalMicroUsd ?? 0n;
  const budgetMicroUsd = usdToMicroUsd(config.globalDailyAiBudgetUsd);

  const billingRow = byKey.get("lithosai_billing_402");
  const manualPauseRow = byKey.get("tutor_manual_pause");
  const dailyRow = byKey.get("global_ai_daily");
  const dailyMeta = asMetaRecord(dailyRow?.meta);
  const overriddenToday = dailyMeta.overrideUtcDate === utcDate;

  let budgetState: GlobalBudgetState = "closed";
  if (!overriddenToday) {
    const computed = computeGlobalBudgetState(spendMicroUsd, budgetMicroUsd);
    budgetState = computed;
    if (dailyRow && dailyMeta.utcDate === utcDate) {
      if (dailyRow.state === "open") {
        budgetState = "open";
      } else if (dailyRow.state === "soft_shed" && budgetState === "closed") {
        budgetState = "soft_shed";
      }
    }
  }

  if (billingRow?.state === "open") {
    return {
      blockingReason: "lithosai_billing_latched",
      budgetState,
      spendMicroUsd,
      budgetMicroUsd,
      overriddenToday,
    };
  }

  if (manualPauseRow?.state === "open") {
    return {
      blockingReason: "tutor_manual_pause",
      budgetState,
      spendMicroUsd,
      budgetMicroUsd,
      overriddenToday,
    };
  }

  if (budgetState === "open") {
    return {
      blockingReason: "global_ai_budget_exhausted",
      budgetState,
      spendMicroUsd,
      budgetMicroUsd,
      overriddenToday,
    };
  }

  return {
    blockingReason: null,
    budgetState,
    spendMicroUsd,
    budgetMicroUsd,
    overriddenToday,
  };
}

export async function getPublicGlobalAiStatus(
  db: AppDb,
  config: QuotaConfig,
  now: Date = new Date(),
): Promise<GlobalAiStatusSummary> {
  const utcDate = formatUtcDate(now);
  const evalResult = await evaluateGlobalBreakersTx(db, utcDate, config);
  const resetAtIso = nextUtcMidnightIso(now);
  const retryAfterSeconds = secondsUntilNextUtcMidnight(now);

  if (evalResult.blockingReason === "lithosai_billing_latched") {
    return {
      state: "paused",
      reason: "billing_paused",
      resetAtIso: null,
      retryAfterSeconds: 3_600,
    };
  }
  if (evalResult.blockingReason === "tutor_manual_pause") {
    return {
      state: "paused",
      reason: "manual_pause",
      resetAtIso: null,
      retryAfterSeconds: 300,
    };
  }
  if (evalResult.blockingReason === "global_ai_budget_exhausted") {
    return {
      state: "paused",
      reason: "budget_exhausted",
      resetAtIso,
      retryAfterSeconds,
    };
  }
  if (evalResult.budgetState === "soft_shed") {
    return {
      state: "soft_shed",
      reason: "budget_soft_shed",
      resetAtIso,
      retryAfterSeconds: null,
    };
  }
  return {
    state: "ok",
    reason: null,
    resetAtIso: null,
    retryAfterSeconds: null,
  };
}

/**
 * Atomically enforces global circuit breakers (including LithosAI 402 latch),
 * active-stream lease (1 per Learner, even for operators), sliding 5-minute burst
 * limit (`pg_advisory_xact_lock`), and UTC daily Tutor turn cap.
 */
export async function admitTutorTurn(
  db: AppDb,
  input: {
    readonly learnerId: string;
    readonly workosUserId: string;
    readonly tutorSessionId?: string | null;
    readonly config: QuotaConfig;
    readonly now?: Date;
    readonly requestId?: string;
    readonly streamId?: string;
  },
): Promise<TutorAdmissionResult> {
  const now = input.now ?? new Date();
  const utcDate = formatUtcDate(now);
  const requestId = input.requestId ?? crypto.randomUUID();
  const streamId = input.streamId ?? crypto.randomUUID();
  const bypassedCaps = isOperatorWorkosUserId(input.workosUserId, input.config);
  const { config } = input;

  return withLearnerTx(db, input.learnerId, async (tx) => {
    const globalState = await evaluateGlobalBreakersTx(tx, utcDate, config);
    if (globalState.blockingReason === "lithosai_billing_latched") {
      return {
        allowed: false,
        code: "lithosai_billing_latched",
        httpStatus: 503,
        retryAfterSeconds: secondsUntilNextUtcMidnight(now),
        resetAtIso: null,
        message:
          "The Tutor is temporarily offline while service capacity is restored. Lessons, Widgets, Tests, Scenario Drills, Mock Exams, and Learner Memory remain fully available.",
      };
    }
    if (globalState.blockingReason === "tutor_manual_pause") {
      return {
        allowed: false,
        code: "tutor_manual_pause",
        httpStatus: 503,
        retryAfterSeconds: 300,
        resetAtIso: null,
        message:
          "The Tutor is temporarily paused for maintenance. Lessons, Widgets, Tests, Scenario Drills, Mock Exams, and Learner Memory remain fully available.",
      };
    }
    if (globalState.blockingReason === "global_ai_budget_exhausted") {
      return {
        allowed: false,
        code: "global_ai_budget_exhausted",
        httpStatus: 503,
        retryAfterSeconds: secondsUntilNextUtcMidnight(now),
        resetAtIso: nextUtcMidnightIso(now),
        message:
          "The Tutor is paused for the rest of today's UTC window to stay within daily budget. It resets at 00:00 UTC. Lessons, Widgets, Tests, Scenario Drills, Mock Exams, and Learner Memory remain fully available.",
      };
    }

    await lockLearnerQuotaTx(tx, input.learnerId);

    // 1. Active-stream lease lock is enforced even for operators.
    const [existingLease] = await tx
      .select()
      .from(learnerActiveStreams)
      .where(eq(learnerActiveStreams.learnerId, input.learnerId))
      .limit(1);

    if (existingLease && existingLease.expiresAt.getTime() > now.getTime()) {
      return {
        allowed: false,
        code: "active_stream_exists",
        httpStatus: 409,
        retryAfterSeconds: STREAM_LEASE_RETRY_AFTER_SECONDS,
        resetAtIso: null,
        message:
          "Another Tutor response is already streaming for your session. Try again in about 5 seconds.",
      };
    }

    let remainingBurstTurns: number | null = null;
    let remainingDailyTurns: number | null = null;

    if (!bypassedCaps) {
      // 2. Burst window (default 8 turns / 5 min).
      const burstWindowStart = new Date(now.getTime() - TUTOR_BURST_WINDOW_MS);
      const recentBurstEvents = await tx
        .select({ createdAt: learnerTurnEvents.createdAt })
        .from(learnerTurnEvents)
        .where(
          and(
            eq(learnerTurnEvents.learnerId, input.learnerId),
            eq(learnerTurnEvents.refunded, false),
            eq(learnerTurnEvents.bypassCaps, false),
            gt(learnerTurnEvents.createdAt, burstWindowStart),
          ),
        )
        .orderBy(asc(learnerTurnEvents.createdAt));

      if (recentBurstEvents.length >= config.tutorBurstLimit5m) {
        const oldest = recentBurstEvents[0];
        const resetAtMs = oldest
          ? oldest.createdAt.getTime() + TUTOR_BURST_WINDOW_MS
          : now.getTime() + TUTOR_BURST_WINDOW_MS;
        const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now.getTime()) / 1_000));
        return {
          allowed: false,
          code: "tutor_burst_limit_exceeded",
          httpStatus: 429,
          retryAfterSeconds,
          resetAtIso: new Date(resetAtMs).toISOString(),
          message:
            "You've sent several messages quickly. Wait a moment for your burst allowance to reset.",
        };
      }

      // 3. Daily UTC turn limit (default 120 / UTC day).
      const [dailyRow] = await tx
        .select({ tutorTurns: learnerDailyUsage.tutorTurns })
        .from(learnerDailyUsage)
        .where(
          and(
            eq(learnerDailyUsage.learnerId, input.learnerId),
            eq(learnerDailyUsage.utcDate, utcDate),
          ),
        )
        .limit(1);
      const usedToday = dailyRow?.tutorTurns ?? 0;

      if (usedToday >= config.tutorDailyLimit) {
        return {
          allowed: false,
          code: "tutor_daily_limit_exceeded",
          httpStatus: 429,
          retryAfterSeconds: secondsUntilNextUtcMidnight(now),
          resetAtIso: nextUtcMidnightIso(now),
          message:
            "You've reached today's Tutor message limit. It resets at 00:00 UTC. Lessons, Widgets, Tests, Scenario Drills, Mock Exams, and Learner Memory remain fully available.",
        };
      }

      remainingBurstTurns = Math.max(0, config.tutorBurstLimit5m - recentBurstEvents.length - 1);
      remainingDailyTurns = Math.max(0, config.tutorDailyLimit - usedToday - 1);
    }

    // All checks passed — acquire/reclaim stream lease and debit turn atomically.
    const expiresAt = new Date(now.getTime() + config.streamLeaseTtlSeconds * 1_000);
    await tx
      .insert(learnerActiveStreams)
      .values({
        learnerId: input.learnerId,
        streamId,
        tutorSessionId: input.tutorSessionId ?? null,
        startedAt: now,
        heartbeatAt: now,
        expiresAt,
      })
      .onConflictDoUpdate({
        target: learnerActiveStreams.learnerId,
        set: {
          streamId,
          tutorSessionId: input.tutorSessionId ?? null,
          startedAt: now,
          heartbeatAt: now,
          expiresAt,
        },
      });

    await tx.insert(learnerTurnEvents).values({
      learnerId: input.learnerId,
      utcDate,
      requestId,
      tutorSessionId: input.tutorSessionId ?? null,
      createdAt: now,
      refunded: false,
      bypassCaps: bypassedCaps,
    });

    if (!bypassedCaps) {
      await tx
        .insert(learnerDailyUsage)
        .values({
          learnerId: input.learnerId,
          utcDate,
          tutorTurns: 1,
          parallelCalls: 0,
          extractionsCount: 0,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [learnerDailyUsage.learnerId, learnerDailyUsage.utcDate],
          set: {
            tutorTurns: sql`${learnerDailyUsage.tutorTurns} + 1`,
            updatedAt: now,
          },
        });
    }

    return {
      allowed: true,
      streamId,
      requestId,
      utcDate,
      bypassedCaps,
      softShed: globalState.budgetState === "soft_shed",
      heartbeatSeconds: config.streamHeartbeatSeconds,
      leaseTtlSeconds: config.streamLeaseTtlSeconds,
      remainingBurstTurns,
      remainingDailyTurns,
    };
  });
}

export async function attachStreamLeaseSession(
  db: AppDb,
  learnerId: string,
  streamId: string,
  requestId: string,
  tutorSessionId: string,
): Promise<void> {
  await withLearnerTx(db, learnerId, async (tx) => {
    await tx
      .update(learnerActiveStreams)
      .set({ tutorSessionId })
      .where(
        and(
          eq(learnerActiveStreams.learnerId, learnerId),
          eq(learnerActiveStreams.streamId, streamId),
        ),
      );
    await tx
      .update(learnerTurnEvents)
      .set({ tutorSessionId })
      .where(
        and(eq(learnerTurnEvents.learnerId, learnerId), eq(learnerTurnEvents.requestId, requestId)),
      );
  });
}

export async function heartbeatStreamLease(
  db: AppDb,
  learnerId: string,
  streamId: string,
  leaseTtlSeconds: number,
  now: Date = new Date(),
): Promise<boolean> {
  const nextExpiry = new Date(now.getTime() + leaseTtlSeconds * 1_000);
  return withLearnerTx(db, learnerId, async (tx) => {
    const updated = await tx
      .update(learnerActiveStreams)
      .set({
        heartbeatAt: now,
        expiresAt: nextExpiry,
      })
      .where(
        and(
          eq(learnerActiveStreams.learnerId, learnerId),
          eq(learnerActiveStreams.streamId, streamId),
        ),
      )
      .returning({ streamId: learnerActiveStreams.streamId });
    return updated.length > 0;
  });
}

export async function releaseStreamLease(
  db: AppDb,
  learnerId: string,
  streamId: string,
): Promise<void> {
  await withLearnerTx(db, learnerId, async (tx) => {
    await tx
      .delete(learnerActiveStreams)
      .where(
        and(
          eq(learnerActiveStreams.learnerId, learnerId),
          eq(learnerActiveStreams.streamId, streamId),
        ),
      );
  });
}

/**
 * Idempotently refunds one admitted Tutor turn on upstream error or empty
 * `finish_reason === "length"` truncation, targeting the exact `utc_date` debited.
 */
export async function refundTutorTurn(
  db: AppDb,
  learnerId: string,
  requestId: string,
  reason: string,
  now: Date = new Date(),
): Promise<{ readonly refunded: boolean }> {
  return withLearnerTx(db, learnerId, async (tx) => {
    await lockLearnerQuotaTx(tx, learnerId);
    const updated = await tx
      .update(learnerTurnEvents)
      .set({
        refunded: true,
        refundedAt: now,
        refundReason: reason.slice(0, 120),
      })
      .where(
        and(
          eq(learnerTurnEvents.learnerId, learnerId),
          eq(learnerTurnEvents.requestId, requestId),
          eq(learnerTurnEvents.refunded, false),
        ),
      )
      .returning({
        utcDate: learnerTurnEvents.utcDate,
        bypassCaps: learnerTurnEvents.bypassCaps,
      });

    const row = updated[0];
    if (!row) {
      return { refunded: false };
    }

    if (!row.bypassCaps) {
      await tx
        .update(learnerDailyUsage)
        .set({
          tutorTurns: sql`GREATEST(0, ${learnerDailyUsage.tutorTurns} - 1)`,
          updatedAt: now,
        })
        .where(
          and(
            eq(learnerDailyUsage.learnerId, learnerId),
            eq(learnerDailyUsage.utcDate, row.utcDate),
          ),
        );
    }

    return { refunded: true };
  });
}

/**
 * Checks global breakers and per-Learner daily Parallel cap (default 40 / UTC day).
 * Exceeding returns a clean RAG-fallback signal without blocking Tutor turns.
 */
export async function admitParallelCall(
  db: AppDb,
  input: {
    readonly learnerId: string;
    readonly workosUserId: string;
    readonly config: QuotaConfig;
    readonly now?: Date;
  },
): Promise<ParallelAdmissionResult> {
  const now = input.now ?? new Date();
  const utcDate = formatUtcDate(now);
  const bypassedCaps = isOperatorWorkosUserId(input.workosUserId, input.config);

  return withLearnerTx(db, input.learnerId, async (tx) => {
    const globalState = await evaluateGlobalBreakersTx(tx, utcDate, input.config);
    if (globalState.blockingReason === "lithosai_billing_latched") {
      return {
        allowed: false,
        reason: "lithosai_billing_latched",
        resetAtIso: null,
        message: "Live official-docs search is temporarily paused — grounded in local Hybrid RAG.",
      };
    }
    if (globalState.blockingReason === "global_ai_budget_exhausted") {
      return {
        allowed: false,
        reason: "global_ai_budget_exhausted",
        resetAtIso: nextUtcMidnightIso(now),
        message:
          "Daily AI budget reached; live official-docs search paused until 00:00 UTC — grounded in local Hybrid RAG.",
      };
    }

    if (bypassedCaps) {
      return {
        allowed: true,
        utcDate,
        bypassedCaps: true,
        callsUsedToday: null,
      };
    }

    await lockLearnerQuotaTx(tx, input.learnerId);
    const [dailyRow] = await tx
      .select({ parallelCalls: learnerDailyUsage.parallelCalls })
      .from(learnerDailyUsage)
      .where(
        and(
          eq(learnerDailyUsage.learnerId, input.learnerId),
          eq(learnerDailyUsage.utcDate, utcDate),
        ),
      )
      .limit(1);

    const used = dailyRow?.parallelCalls ?? 0;
    if (used >= input.config.parallelDailyLimit) {
      return {
        allowed: false,
        reason: "daily_quota_exceeded",
        resetAtIso: nextUtcMidnightIso(now),
        message:
          "Daily live official-docs search limit reached — grounded in local Hybrid RAG. Resets at 00:00 UTC.",
      };
    }

    await tx
      .insert(learnerDailyUsage)
      .values({
        learnerId: input.learnerId,
        utcDate,
        tutorTurns: 0,
        parallelCalls: 1,
        extractionsCount: 0,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [learnerDailyUsage.learnerId, learnerDailyUsage.utcDate],
        set: {
          parallelCalls: sql`${learnerDailyUsage.parallelCalls} + 1`,
          updatedAt: now,
        },
      });

    return {
      allowed: true,
      utcDate,
      bypassedCaps: false,
      callsUsedToday: used + 1,
    };
  });
}

/**
 * Checks global spend breaker (`soft_shed` defers extractions, `open`/402 blocks them)
 * and per-Learner daily extraction cap (default 20 / UTC day).
 */
export async function admitExtractionJob(
  db: AppDb,
  input: {
    readonly learnerId: string;
    readonly workosUserId?: string;
    readonly config: QuotaConfig;
    readonly now?: Date;
  },
): Promise<ExtractionAdmissionResult> {
  const now = input.now ?? new Date();
  const utcDate = formatUtcDate(now);

  return withLearnerTx(db, input.learnerId, async (tx) => {
    const globalState = await evaluateGlobalBreakersTx(tx, utcDate, input.config);
    if (globalState.blockingReason === "lithosai_billing_latched") {
      return {
        allowed: false,
        reason: "lithosai_billing_latched",
        defer: true,
      };
    }
    if (globalState.blockingReason === "global_ai_budget_exhausted") {
      return {
        allowed: false,
        reason: "global_ai_budget_exhausted",
        defer: true,
      };
    }
    if (globalState.budgetState === "soft_shed") {
      return {
        allowed: false,
        reason: "global_ai_soft_shed",
        defer: true,
      };
    }

    let workosUserId = input.workosUserId;
    if (!workosUserId) {
      const [learnerRow] = await tx
        .select({ workosUserId: learners.workosUserId })
        .from(learners)
        .where(eq(learners.learnerId, input.learnerId))
        .limit(1);
      workosUserId = learnerRow?.workosUserId ?? "";
    }

    const bypassedCaps = isOperatorWorkosUserId(workosUserId, input.config);
    if (bypassedCaps) {
      return {
        allowed: true,
        utcDate,
        bypassedCaps: true,
      };
    }

    await lockLearnerQuotaTx(tx, input.learnerId);
    const [dailyRow] = await tx
      .select({ extractionsCount: learnerDailyUsage.extractionsCount })
      .from(learnerDailyUsage)
      .where(
        and(
          eq(learnerDailyUsage.learnerId, input.learnerId),
          eq(learnerDailyUsage.utcDate, utcDate),
        ),
      )
      .limit(1);

    const used = dailyRow?.extractionsCount ?? 0;
    if (used >= input.config.extractionDailyLimit) {
      return {
        allowed: false,
        reason: "daily_quota_exceeded",
        defer: false,
      };
    }

    await tx
      .insert(learnerDailyUsage)
      .values({
        learnerId: input.learnerId,
        utcDate,
        tutorTurns: 0,
        parallelCalls: 0,
        extractionsCount: 1,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: [learnerDailyUsage.learnerId, learnerDailyUsage.utcDate],
        set: {
          extractionsCount: sql`${learnerDailyUsage.extractionsCount} + 1`,
          updatedAt: now,
        },
      });

    return {
      allowed: true,
      utcDate,
      bypassedCaps: false,
    };
  });
}

/**
 * Atomically records estimated upstream AI/search spend for the UTC day and updates
 * `system_circuit_breakers.global_ai_daily` at exact 80% (`soft_shed`) and 100% (`open`).
 */
export async function recordGlobalAiSpend(
  db: AppDb,
  input: {
    readonly provider: "lithosai" | "parallel";
    readonly costMicroUsd: bigint;
    readonly config: QuotaConfig;
    readonly now?: Date;
  },
): Promise<{
  readonly utcDate: string;
  readonly totalMicroUsd: bigint;
  readonly budgetMicroUsd: bigint;
  readonly state: GlobalBudgetState;
}> {
  const now = input.now ?? new Date();
  const utcDate = formatUtcDate(now);
  const delta = input.costMicroUsd > 0n ? input.costMicroUsd : 0n;
  const budgetMicroUsd = usdToMicroUsd(input.config.globalDailyAiBudgetUsd);

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended(${`intercept:global_spend:${utcDate}`}, 0))`,
    );

    const lithosDelta = input.provider === "lithosai" ? delta : 0n;
    const parallelDelta = input.provider === "parallel" ? delta : 0n;

    const [spendRow] = await tx
      .insert(globalDailyAiSpend)
      .values({
        utcDate,
        lithosaiMicroUsd: lithosDelta,
        parallelMicroUsd: parallelDelta,
        totalMicroUsd: delta,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: globalDailyAiSpend.utcDate,
        set: {
          lithosaiMicroUsd: sql`${globalDailyAiSpend.lithosaiMicroUsd} + ${lithosDelta}`,
          parallelMicroUsd: sql`${globalDailyAiSpend.parallelMicroUsd} + ${parallelDelta}`,
          totalMicroUsd: sql`${globalDailyAiSpend.totalMicroUsd} + ${delta}`,
          updatedAt: now,
        },
      })
      .returning();

    const totalMicroUsd = spendRow?.totalMicroUsd ?? delta;
    const [existingBreaker] = await tx
      .select()
      .from(systemCircuitBreakers)
      .where(eq(systemCircuitBreakers.breakerKey, "global_ai_daily"))
      .limit(1);

    const prevMeta = asMetaRecord(existingBreaker?.meta);
    const overriddenToday = prevMeta.overrideUtcDate === utcDate;
    const effectiveState: GlobalBudgetState = overriddenToday
      ? "closed"
      : computeGlobalBudgetState(totalMicroUsd, budgetMicroUsd);

    const nextMeta: Record<string, unknown> = {
      ...prevMeta,
      utcDate,
      spendMicroUsd: totalMicroUsd.toString(),
      budgetMicroUsd: budgetMicroUsd.toString(),
    };

    const openedAt =
      effectiveState === "open"
        ? prevMeta.utcDate === utcDate && existingBreaker?.openedAt
          ? existingBreaker.openedAt
          : now
        : null;
    const cooldownUntil = effectiveState === "open" ? nextUtcMidnightDate(now) : null;

    await tx
      .insert(systemCircuitBreakers)
      .values({
        breakerKey: "global_ai_daily",
        state: effectiveState,
        openedAt,
        cooldownUntil,
        failureCount: effectiveState === "open" ? 1 : 0,
        meta: nextMeta,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemCircuitBreakers.breakerKey,
        set: {
          state: effectiveState,
          openedAt,
          cooldownUntil,
          failureCount: effectiveState === "open" ? 1 : 0,
          meta: nextMeta,
          updatedAt: now,
        },
      });

    return { utcDate, totalMicroUsd, budgetMicroUsd, state: effectiveState };
  });
}

/**
 * Immediately latches `lithosai_billing_402` open across UTC midnight until explicit
 * operator reset. Never auto-closes or retries.
 */
export async function latchBillingBreaker(
  db: AppDb,
  input: {
    readonly reason: string;
    readonly errorCode?: string | null;
    readonly now?: Date;
  },
): Promise<BreakerSnapshot> {
  const now = input.now ?? new Date();
  const meta = {
    reason: input.reason.slice(0, 240),
    errorCode: input.errorCode ?? "insufficient_quota",
    latchedAt: now.toISOString(),
  };

  const [row] = await db
    .insert(systemCircuitBreakers)
    .values({
      breakerKey: "lithosai_billing_402",
      state: "open",
      openedAt: now,
      cooldownUntil: null,
      failureCount: 1,
      meta,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: systemCircuitBreakers.breakerKey,
      set: {
        state: "open",
        openedAt: now,
        cooldownUntil: null,
        failureCount: sql`${systemCircuitBreakers.failureCount} + 1`,
        meta,
        updatedAt: now,
      },
    })
    .returning();

  if (!row) {
    throw new Error("Failed to latch lithosai_billing_402 circuit breaker");
  }
  return toBreakerSnapshot(row);
}

export async function listCircuitBreakers(db: AppDb): Promise<BreakerSnapshot[]> {
  const rows = await db
    .select()
    .from(systemCircuitBreakers)
    .orderBy(asc(systemCircuitBreakers.breakerKey));
  return rows.map(toBreakerSnapshot);
}

export async function resetCircuitBreaker(
  db: AppDb,
  input: {
    readonly breakerKey: ResettableBreakerKey;
    readonly operatorWorkosUserId: string;
    readonly now?: Date;
    readonly overrideCurrentUtcDay?: boolean;
  },
): Promise<BreakerSnapshot> {
  const now = input.now ?? new Date();
  const utcDate = formatUtcDate(now);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(systemCircuitBreakers)
      .where(eq(systemCircuitBreakers.breakerKey, input.breakerKey))
      .limit(1);

    const prevMeta = asMetaRecord(existing?.meta);
    const nextMeta: Record<string, unknown> = {
      ...prevMeta,
      resetBy: input.operatorWorkosUserId,
      resetAt: now.toISOString(),
    };
    if (input.breakerKey === "global_ai_daily") {
      if (input.overrideCurrentUtcDay) {
        nextMeta.overrideUtcDate = utcDate;
      } else {
        delete nextMeta.overrideUtcDate;
      }
    } else {
      delete nextMeta.reason;
      delete nextMeta.errorCode;
      delete nextMeta.latchedAt;
    }

    const [row] = await tx
      .insert(systemCircuitBreakers)
      .values({
        breakerKey: input.breakerKey,
        state: "closed",
        openedAt: null,
        cooldownUntil: null,
        failureCount: 0,
        meta: nextMeta,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemCircuitBreakers.breakerKey,
        set: {
          state: "closed",
          openedAt: null,
          cooldownUntil: null,
          failureCount: 0,
          meta: nextMeta,
          updatedAt: now,
        },
      })
      .returning();

    if (!row) {
      throw new Error(`Failed to reset circuit breaker ${input.breakerKey}`);
    }
    return toBreakerSnapshot(row);
  });
}
