import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { PgBoss } from "pg-boss";
import {
  EXTRACTION_IDLE_TIMEOUT_MS,
  EXTRACTION_REASONING_PRUNE_AGE_MS,
} from "@/core/memory/extraction";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { EmbeddingPort } from "@/core/ports/embedding";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import type { QuotaConfig } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  type RollupAndPruneResult,
  runTelemetryRollupAndPrune,
  upsertServiceHeartbeat,
} from "@/db/repositories/observability";
import { createPostgresTutorRepository } from "@/db/repositories/tutor-sessions";
import { withLearnerTx } from "@/db/rls";
import { tutorMessages, tutorSessions } from "@/db/schema";
import { runSessionExtraction } from "./extraction-runner";
import {
  EXTRACTION_QUEUE,
  ExtractionJobPayloadSchema,
  enqueueSessionExtractionTx,
  ensureWorkerQueues,
  IDLE_SWEEP_QUEUE,
  OPS_ALERT_SWEEP_QUEUE,
  REASONING_PRUNE_QUEUE,
  TELEMETRY_ROLLUP_QUEUE,
} from "./queues";

export interface MemoryWorkerLogger {
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
}

export const DEFAULT_WORKER_HEARTBEAT_FILE = "/tmp/intercept-worker-heartbeat";

export interface StartMemoryWorkerOptions {
  readonly databaseUrl: string;
  readonly db: AppDb;
  readonly model: TutorModelPort;
  readonly embeddingPort: EmbeddingPort | null;
  readonly clock?: Clock;
  readonly logger?: MemoryWorkerLogger;
  readonly extractionModel?: string;
  readonly pollingIntervalSeconds?: number;
  readonly localConcurrency?: number;
  readonly extractionRetryLimit?: number;
  readonly extractionRetryDelaySeconds?: number;
  readonly registerSchedules?: boolean;
  readonly quotaConfig?: QuotaConfig;
  readonly heartbeatIntervalMs?: number;
  readonly heartbeatFilePath?: string | null;
  readonly runAlertSweep?: () => Promise<unknown>;
}

async function writeHeartbeatFileAtomic(filePath: string, timestamp: Date): Promise<void> {
  const dir = path.dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;
  try {
    await writeFile(tmpPath, `${timestamp.getTime()}\n`, "utf8");
    await rename(tmpPath, filePath);
  } catch (error) {
    await unlink(tmpPath).catch(() => undefined);
    throw error;
  }
}

export interface MemoryWorkerHandle {
  readonly boss: PgBoss;
  readonly runIdleSessionSweep: () => Promise<{
    readonly scanned: number;
    readonly queued: number;
  }>;
  readonly runReasoningPruneSweep: () => Promise<{
    readonly learners: number;
    readonly prunedSessions: number;
  }>;
  readonly runTelemetryRollup: () => Promise<RollupAndPruneResult>;
  readonly stop: () => Promise<void>;
}

const NOOP_LOGGER: MemoryWorkerLogger = {
  info() {},
  warn() {},
  error() {},
};

export async function runIdleSessionSweepOnce(deps: {
  readonly db: AppDb;
  readonly boss: Pick<PgBoss, "send">;
  readonly clock?: Clock;
  readonly logger?: MemoryWorkerLogger;
}): Promise<{ readonly scanned: number; readonly queued: number }> {
  const clock = deps.clock ?? new SystemClock();
  const logger = deps.logger ?? NOOP_LOGGER;
  const now = clock.now();
  const cutoff = new Date(now.getTime() - EXTRACTION_IDLE_TIMEOUT_MS);
  const result = await deps.db.execute<{
    tutor_session_id: string;
    learner_id: string;
  }>(
    sql`SELECT tutor_session_id, learner_id FROM list_idle_tutor_sessions_for_extraction(${cutoff.toISOString()}::timestamptz, 50)`,
  );

  let queued = 0;
  for (const row of result.rows) {
    const didQueue = await withLearnerTx(deps.db, row.learner_id, async (tx) => {
      const [session] = await tx
        .select()
        .from(tutorSessions)
        .where(
          and(
            eq(tutorSessions.learnerId, row.learner_id),
            eq(tutorSessions.tutorSessionId, row.tutor_session_id),
          ),
        )
        .for("update")
        .limit(1);

      if (!session) {
        return false;
      }
      if (
        session.status !== "active" ||
        session.extractionStatus !== "pending" ||
        session.lastActivityAt >= cutoff
      ) {
        return false;
      }

      await tx
        .update(tutorMessages)
        .set({ reasoningContent: null })
        .where(
          and(
            eq(tutorMessages.learnerId, row.learner_id),
            eq(tutorMessages.tutorSessionId, row.tutor_session_id),
          ),
        );

      await tx
        .update(tutorSessions)
        .set({
          status: "closed",
          closedAt: session.closedAt ?? now,
          reasoningPrunedAt: session.reasoningPrunedAt ?? now,
        })
        .where(
          and(
            eq(tutorSessions.learnerId, row.learner_id),
            eq(tutorSessions.tutorSessionId, row.tutor_session_id),
          ),
        );

      const enq = await enqueueSessionExtractionTx(deps.boss, tx, {
        learnerId: row.learner_id,
        tutorSessionId: row.tutor_session_id,
        reason: "idle_timeout",
      });
      return enq.enqueued;
    });
    if (didQueue) {
      queued += 1;
    }
  }

  logger.info("Idle Tutor Session sweep complete", { scanned: result.rows.length, queued });
  return { scanned: result.rows.length, queued };
}

export async function runReasoningPruneSweepOnce(deps: {
  readonly db: AppDb;
  readonly clock?: Clock;
  readonly logger?: MemoryWorkerLogger;
}): Promise<{ readonly learners: number; readonly prunedSessions: number }> {
  const clock = deps.clock ?? new SystemClock();
  const logger = deps.logger ?? NOOP_LOGGER;
  const tutorRepo = createPostgresTutorRepository(deps.db);
  const now = clock.now();
  const cutoff = new Date(now.getTime() - EXTRACTION_REASONING_PRUNE_AGE_MS);
  const result = await deps.db.execute<{ learner_id: string }>(
    sql`SELECT learner_id FROM list_learners_with_stale_reasoning(${cutoff.toISOString()}::timestamptz, 100)`,
  );

  let prunedSessions = 0;
  for (const row of result.rows) {
    prunedSessions += await tutorRepo.pruneInactiveReasoning(row.learner_id, cutoff, now);
  }
  logger.info("24h reasoning_content prune sweep complete", {
    learners: result.rows.length,
    prunedSessions,
  });
  return { learners: result.rows.length, prunedSessions };
}

/**
 * Starts the dedicated `pg-boss` v12 Learner Memory worker in its isolated `pgboss` schema.
 *
 * Guarantees:
 * - `createSchema: false` (schema bootstrapped by migration 0016 / postgres init with least privilege).
 * - `groupConcurrency: 1` per Learner so extractions for the same Learner serialize strictly.
 * - `policy: "exclusive"` + `singletonKey = tutorSessionId` prevents duplicate session jobs.
 * - Scheduled 10-minute idle-timeout sweep closes open sessions and enqueues extraction atomically.
 * - Scheduled 24-hour `reasoning_content` inactivity pruner nulls stale traces under FORCE RLS.
 */
export async function startMemoryWorker(
  options: StartMemoryWorkerOptions,
): Promise<MemoryWorkerHandle> {
  const clock = options.clock ?? new SystemClock();
  const logger = options.logger ?? NOOP_LOGGER;
  const retryLimit = options.extractionRetryLimit ?? 5;
  const pollingIntervalSeconds = options.pollingIntervalSeconds ?? 2;
  const localConcurrency = options.localConcurrency ?? 4;

  const boss = new PgBoss({
    connectionString: options.databaseUrl,
    schema: "pgboss",
    createSchema: false,
    schedule: options.registerSchedules !== false,
    supervise: true,
    instanceName: "intercept-memory-worker",
  });

  boss.on("error", (err) => {
    logger.error("pg-boss worker error", { err: err.message });
  });
  boss.on("warning", (warning) => {
    logger.warn("pg-boss worker warning", { message: warning.message });
  });

  await boss.start();
  await ensureWorkerQueues(boss, {
    extractionRetryLimit: retryLimit,
    extractionRetryDelaySeconds: options.extractionRetryDelaySeconds,
  });

  const heartbeatIntervalMs = options.heartbeatIntervalMs ?? 30_000;
  const heartbeatFilePath = options.heartbeatFilePath ?? null;
  let stopped = false;
  const writeHeartbeat = async () => {
    const now = clock.now();
    try {
      await upsertServiceHeartbeat(options.db, "worker", now, {
        instanceName: "intercept-memory-worker",
      });
    } catch (error) {
      logger.warn("Failed to update worker heartbeat", {
        err: error instanceof Error ? error.message : String(error),
      });
      return;
    }
    if (heartbeatFilePath && !stopped) {
      try {
        await writeHeartbeatFileAtomic(heartbeatFilePath, now);
      } catch (error) {
        logger.warn("Failed to write worker heartbeat file", {
          err: error instanceof Error ? error.message : String(error),
        });
      }
    }
  };
  await writeHeartbeat();
  const heartbeatTimer = setInterval(() => {
    void writeHeartbeat();
  }, heartbeatIntervalMs);
  heartbeatTimer.unref?.();

  const runIdleSessionSweep = () =>
    runIdleSessionSweepOnce({
      db: options.db,
      boss,
      clock,
      logger,
    });

  const runReasoningPruneSweep = () =>
    runReasoningPruneSweepOnce({
      db: options.db,
      clock,
      logger,
    });

  await boss.work(
    EXTRACTION_QUEUE,
    {
      batchSize: 1,
      localConcurrency,
      groupConcurrency: 1,
      pollingIntervalSeconds,
    },
    async (jobs) => {
      for (const job of jobs) {
        const payload = ExtractionJobPayloadSchema.parse(job.data);
        const isFinalAttempt = job.retryCount >= retryLimit;
        logger.info("Running session extraction job", {
          jobId: job.id,
          tutorSessionId: payload.tutorSessionId,
          learnerId: payload.learnerId,
          reason: payload.reason,
          retryCount: job.retryCount,
        });

        try {
          const outcome = await runSessionExtraction(
            {
              db: options.db,
              model: options.model,
              embeddingPort: options.embeddingPort,
              clock,
              extractionModel: options.extractionModel,
              quotaConfig: options.quotaConfig,
            },
            {
              learnerId: payload.learnerId,
              tutorSessionId: payload.tutorSessionId,
              markFailedOnError: isFinalAttempt,
            },
          );

          logger.info("Session extraction job settled", {
            jobId: job.id,
            tutorSessionId: payload.tutorSessionId,
            outcome: outcome.status,
          });
        } catch (error) {
          logger.error("Session extraction job failed", {
            jobId: job.id,
            tutorSessionId: payload.tutorSessionId,
            retryCount: job.retryCount,
            isFinalAttempt,
            err: error instanceof Error ? error.message : String(error),
          });
          throw error;
        }
      }
    },
  );

  await boss.work(
    IDLE_SWEEP_QUEUE,
    {
      batchSize: 1,
      localConcurrency: 1,
      pollingIntervalSeconds: Math.max(pollingIntervalSeconds, 2),
    },
    async () => {
      await runIdleSessionSweep();
    },
  );

  const runTelemetryRollup = async () => {
    const result = await runTelemetryRollupAndPrune(options.db, {
      now: clock.now(),
      retentionDays: 90,
    });
    logger.info("Nightly AI telemetry rollup and 90-day prune complete", {
      rolledUpGroups: result.rolledUpGroups,
      prunedRows: result.prunedRows,
      cutoffIso: result.cutoffIso,
    });
    return result;
  };

  await boss.work(
    REASONING_PRUNE_QUEUE,
    {
      batchSize: 1,
      localConcurrency: 1,
      pollingIntervalSeconds: Math.max(pollingIntervalSeconds, 2),
    },
    async () => {
      await runReasoningPruneSweep();
    },
  );

  await boss.work(
    TELEMETRY_ROLLUP_QUEUE,
    {
      batchSize: 1,
      localConcurrency: 1,
      pollingIntervalSeconds: Math.max(pollingIntervalSeconds, 5),
    },
    async () => {
      await runTelemetryRollup();
    },
  );

  if (options.runAlertSweep) {
    const alertSweep = options.runAlertSweep;
    await boss.work(
      OPS_ALERT_SWEEP_QUEUE,
      {
        batchSize: 1,
        localConcurrency: 1,
        pollingIntervalSeconds: Math.max(pollingIntervalSeconds, 5),
      },
      async () => {
        await alertSweep();
      },
    );
  }

  if (options.registerSchedules !== false) {
    await boss.schedule(IDLE_SWEEP_QUEUE, "*/2 * * * *", {}, { tz: "UTC" });
    await boss.schedule(REASONING_PRUNE_QUEUE, "15 * * * *", {}, { tz: "UTC" });
    await boss.schedule(TELEMETRY_ROLLUP_QUEUE, "15 0 * * *", {}, { tz: "UTC" });
    if (options.runAlertSweep) {
      await boss.schedule(OPS_ALERT_SWEEP_QUEUE, "*/1 * * * *", {}, { tz: "UTC" });
    }
  }

  return {
    boss,
    runIdleSessionSweep,
    runReasoningPruneSweep,
    runTelemetryRollup,
    stop: async () => {
      stopped = true;
      clearInterval(heartbeatTimer);
      await boss.stop({ graceful: true, timeout: 25_000 });
      if (heartbeatFilePath) {
        await unlink(heartbeatFilePath).catch(() => undefined);
      }
    },
  };
}
