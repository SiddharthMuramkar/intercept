import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import type { Pool } from "pg";
import { PgBoss } from "pg-boss";
import type { StructuredLogger } from "@/core/observability/logger";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { EmbeddingPort } from "@/core/ports/embedding";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { parseQuotaConfig } from "@/core/quotas/config";
import type { QuotaConfig } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  type RollupAndPruneResult,
  runTelemetryRollupAndPrune,
  upsertServiceHeartbeat,
} from "@/db/repositories/observability";
import { getRuntimeLogger } from "@/lib/observability/logger";
import { evaluateAndDispatchOpsAlerts } from "@/lib/observability/ops-monitor";
import { runSessionExtraction } from "@/worker/extraction-runner";
import { EXTRACTION_QUEUE, ExtractionJobPayloadSchema, ensureWorkerQueues } from "@/worker/queues";
import { runIdleSessionSweepOnce, runReasoningPruneSweepOnce } from "@/worker/runtime";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function constantTimeSecretMatch(provided: string, expected: string): boolean {
  const cleanProvided = provided.trim();
  const cleanExpected = expected.trim();
  if (cleanExpected.length === 0 || cleanProvided.length === 0) {
    return false;
  }
  const a = createHash("sha256").update(cleanProvided, "utf8").digest();
  const b = createHash("sha256").update(cleanExpected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export function verifyCronBearerAuth(
  request: NextRequest,
  expectedSecret: string | undefined = process.env.CRON_SECRET,
): NextResponse | null {
  const authHeader = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const provided = match?.[1] ?? "";
  if (!provided || !constantTimeSecretMatch(provided, expectedSecret ?? "")) {
    return NextResponse.json(
      { error: "unauthorized", message: "Invalid or missing cron bearer secret." },
      { status: 401, headers: NO_STORE },
    );
  }
  return null;
}

export interface CronBossLike {
  send: PgBoss["send"];
  fetch: PgBoss["fetch"];
  complete: PgBoss["complete"];
  fail: PgBoss["fail"];
  stop: PgBoss["stop"];
}

export interface CronWorkerDeps {
  readonly db: AppDb;
  readonly pool: Pool;
  readonly databaseUrl: string;
  readonly clock?: Clock;
  readonly logger?: StructuredLogger;
  readonly cronSecret?: string;
  readonly quotaConfig?: QuotaConfig;
  readonly model?: TutorModelPort | null;
  readonly embeddingPort?: EmbeddingPort | null;
  readonly extractionModel?: string;
  readonly maxExtractionJobs?: number;
  readonly extractionBudgetMs?: number;
  readonly createBoss?: () => Promise<CronBossLike>;
  readonly runAlertSweep?: () => Promise<unknown>;
}

async function startDefaultCronBoss(databaseUrl: string): Promise<CronBossLike> {
  const boss = new PgBoss({
    connectionString: databaseUrl,
    schema: "pgboss",
    createSchema: false,
    supervise: false,
    schedule: false,
    registerInstance: false,
  });
  await boss.start();
  await ensureWorkerQueues(boss);
  return boss;
}

/**
 * Serverless Vercel Cron worker tick (`GET /api/cron/worker`, every 2 minutes).
 * Replaces the long-running `pg-boss` worker loop in serverless environments:
 * 1. Writes worker heartbeat to `ops_service_heartbeats`
 * 2. Runs idle Tutor Session sweep (closes idle >10m sessions and enqueues extraction)
 * 3. Drains queued `learner-session-extract` jobs sequentially within budget (skipped safely if LithosAI key not set)
 * 4. Evaluates and dispatches deduplicated P1/P2 ops alerts
 */
export async function handleCronWorkerGet(
  request: NextRequest,
  deps: CronWorkerDeps,
): Promise<NextResponse> {
  const authError = verifyCronBearerAuth(request, deps.cronSecret);
  if (authError) {
    return authError;
  }

  const clock = deps.clock ?? new SystemClock();
  const logger = deps.logger ?? getRuntimeLogger();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const maxJobs = deps.maxExtractionJobs ?? 5;
  const budgetMs = deps.extractionBudgetMs ?? 200_000;
  const startedAtMs = Date.now();

  await upsertServiceHeartbeat(deps.db, "worker", clock.now(), {
    instanceName: "vercel-cron-worker",
  });

  const boss = deps.createBoss
    ? await deps.createBoss()
    : await startDefaultCronBoss(deps.databaseUrl);

  let idleSweep = { scanned: 0, queued: 0 };
  let drained = 0;
  let completed = 0;
  let failed = 0;
  let skippedUnconfigured = false;

  try {
    idleSweep = await runIdleSessionSweepOnce({
      db: deps.db,
      boss,
      clock,
      logger,
    });

    if (!deps.model) {
      skippedUnconfigured = true;
    } else {
      for (let i = 0; i < maxJobs; i += 1) {
        if (Date.now() - startedAtMs >= budgetMs) {
          break;
        }
        const jobs = await boss.fetch(EXTRACTION_QUEUE, {
          batchSize: 1,
          includeMetadata: true,
        });
        const job = jobs[0];
        if (!job) {
          break;
        }
        drained += 1;
        const payload = ExtractionJobPayloadSchema.parse(job.data);
        const isFinalAttempt = job.retryCount >= job.retryLimit;

        try {
          const outcome = await runSessionExtraction(
            {
              db: deps.db,
              model: deps.model,
              embeddingPort: deps.embeddingPort ?? null,
              clock,
              extractionModel: deps.extractionModel,
              quotaConfig,
            },
            {
              learnerId: payload.learnerId,
              tutorSessionId: payload.tutorSessionId,
              markFailedOnError: isFinalAttempt,
            },
          );
          await boss.complete(EXTRACTION_QUEUE, job.id, { outcome: outcome.status });
          completed += 1;
        } catch (error) {
          const errMessage = error instanceof Error ? error.message : String(error);
          logger.error("Cron session extraction job failed", {
            jobId: job.id,
            tutorSessionId: payload.tutorSessionId,
            retryCount: job.retryCount,
            isFinalAttempt,
            err: errMessage,
          });
          await boss.fail(EXTRACTION_QUEUE, job.id, { message: errMessage });
          failed += 1;
        }
      }
    }
  } finally {
    await boss.stop({ graceful: true, timeout: 10_000 }).catch(() => undefined);
  }

  let alertsEvaluated = false;
  try {
    if (deps.runAlertSweep) {
      await deps.runAlertSweep();
    } else {
      await evaluateAndDispatchOpsAlerts({
        db: deps.db,
        pool: deps.pool,
        quotaConfig,
        now: clock.now(),
        logger,
      });
    }
    alertsEvaluated = true;
  } catch (error) {
    logger.warn("Cron ops alert sweep failed", {
      err: error instanceof Error ? error.message : String(error),
    });
  }

  return NextResponse.json(
    {
      ok: true,
      checkedAt: clock.now().toISOString(),
      idleSweep,
      extraction: {
        drained,
        completed,
        failed,
        skippedUnconfigured,
      },
      alertsEvaluated,
    },
    { status: 200, headers: NO_STORE },
  );
}

export async function handleCronReasoningPruneGet(
  request: NextRequest,
  deps: {
    readonly db: AppDb;
    readonly clock?: Clock;
    readonly logger?: StructuredLogger;
    readonly cronSecret?: string;
  },
): Promise<NextResponse> {
  const authError = verifyCronBearerAuth(request, deps.cronSecret);
  if (authError) {
    return authError;
  }
  const clock = deps.clock ?? new SystemClock();
  const result = await runReasoningPruneSweepOnce({
    db: deps.db,
    clock,
    logger: deps.logger ?? getRuntimeLogger(),
  });
  return NextResponse.json(
    {
      ok: true,
      checkedAt: clock.now().toISOString(),
      ...result,
    },
    { status: 200, headers: NO_STORE },
  );
}

export async function handleCronTelemetryRollupGet(
  request: NextRequest,
  deps: {
    readonly db: AppDb;
    readonly clock?: Clock;
    readonly cronSecret?: string;
    readonly retentionDays?: number;
  },
): Promise<NextResponse> {
  const authError = verifyCronBearerAuth(request, deps.cronSecret);
  if (authError) {
    return authError;
  }
  const clock = deps.clock ?? new SystemClock();
  const result: RollupAndPruneResult = await runTelemetryRollupAndPrune(deps.db, {
    now: clock.now(),
    retentionDays: deps.retentionDays ?? 90,
  });
  return NextResponse.json(
    {
      ok: true,
      checkedAt: clock.now().toISOString(),
      ...result,
    },
    { status: 200, headers: NO_STORE },
  );
}
