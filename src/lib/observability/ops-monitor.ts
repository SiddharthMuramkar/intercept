import "server-only";

import { statfs } from "node:fs/promises";
import os from "node:os";
import type { Pool } from "pg";
import {
  CACHE_HIT_MIN_PCT,
  DISK_USED_ALERT_PCT,
  DISK_USED_UNHEALTHY_PCT,
  type OpsAlertSnapshot,
  TEI_FALLBACK_ALERT_THRESHOLD_MS,
  WORKER_STALE_THRESHOLD_MS,
} from "@/core/observability/alerts";
import type { StructuredLogger } from "@/core/observability/logger";
import type {
  DeepHealthReport,
  DeepHealthSubsystem,
  SubsystemHealthStatus,
} from "@/core/observability/types";
import type { AlertWebhookPort } from "@/core/ports/alert-webhook";
import { parseQuotaConfig } from "@/core/quotas/config";
import type { BreakerSnapshot, GlobalAiStatusSummary, QuotaConfig } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  type DailySpendSummary,
  type DailyTelemetryRollupDto,
  getDailySpendSummary,
  getPgBossQueueStatus,
  getTelemetrySummary24h,
  listDailyTelemetryRollups,
  listOpsAlertStates,
  type OpsAlertStateDto,
  type PgBossQueueStatus,
  type SyncAlertsResult,
  syncAndDispatchAlerts,
  type TelemetrySummary24h,
} from "@/db/repositories/observability";
import { getPublicGlobalAiStatus, listCircuitBreakers } from "@/db/repositories/quotas";
import { checkDatabaseHealth } from "@/db/rls";
import { getRuntimeLogger } from "./logger";
import { createJsonAlertWebhookAdapter } from "./webhook-adapter";

export interface DiskUsageInfo {
  readonly path: string;
  readonly totalBytes: number;
  readonly freeBytes: number;
  readonly usedPct: number;
  readonly freePct: number;
}

export interface TeiHealthCheckResult {
  readonly configured: boolean;
  readonly healthy: boolean;
  readonly latencyMs: number;
}

export interface OpsMonitorDeps {
  readonly db: AppDb;
  readonly pool: Pool;
  readonly quotaConfig?: QuotaConfig;
  readonly now?: Date;
  readonly diskPath?: string;
  readonly checkTeiHealth?: () => Promise<TeiHealthCheckResult>;
  readonly getDiskUsage?: () => Promise<DiskUsageInfo>;
  readonly webhookPort?: AlertWebhookPort | null;
  readonly logger?: StructuredLogger;
}

export interface CollectedOpsSnapshot {
  readonly checkedAt: string;
  readonly health: DeepHealthReport;
  readonly alertSnapshot: OpsAlertSnapshot;
  readonly aiStatus: GlobalAiStatusSummary;
  readonly breakers: BreakerSnapshot[];
  readonly spend: DailySpendSummary;
  readonly telemetry24h: TelemetrySummary24h;
  readonly queueStatus: PgBossQueueStatus;
}

export interface OpsDashboardPayload extends CollectedOpsSnapshot {
  readonly alerts: OpsAlertStateDto[];
  readonly dailyRollups: DailyTelemetryRollupDto[];
}

export async function readHostDiskUsage(
  targetPath: string = process.env.VERCEL === "1" ? os.tmpdir() : process.cwd(),
): Promise<DiskUsageInfo> {
  const stats = await statfs(targetPath);
  const totalBytes = Number(stats.blocks) * Number(stats.bsize);
  const freeBytes = Number(stats.bavail) * Number(stats.bsize);
  const usedBytes = Math.max(0, totalBytes - freeBytes);
  const usedPct = totalBytes > 0 ? (usedBytes / totalBytes) * 100 : 0;
  const freePct = totalBytes > 0 ? (freeBytes / totalBytes) * 100 : 0;
  return {
    path: targetPath,
    totalBytes,
    freeBytes,
    usedPct: Number(usedPct.toFixed(2)),
    freePct: Number(freePct.toFixed(2)),
  };
}

export async function checkRuntimeTeiHealth(timeoutMs = 1_500): Promise<TeiHealthCheckResult> {
  const teiUrl = process.env.TEI_URL?.trim().replace(/\/+$/, "") ?? "";
  if (!teiUrl) {
    return { configured: false, healthy: false, latencyMs: 0 };
  }
  const startedAt = Date.now();
  try {
    const res = await fetch(`${teiUrl}/health`, {
      method: "GET",
      signal: AbortSignal.timeout(timeoutMs),
    });
    return {
      configured: true,
      healthy: res.ok,
      latencyMs: Date.now() - startedAt,
    };
  } catch {
    return {
      configured: true,
      healthy: false,
      latencyMs: Date.now() - startedAt,
    };
  }
}

function worstStatus(statuses: readonly SubsystemHealthStatus[]): SubsystemHealthStatus {
  if (statuses.includes("unhealthy")) return "unhealthy";
  if (statuses.includes("degraded")) return "degraded";
  return "healthy";
}

function buildTeiSubsystem(
  teiCheck: TeiHealthCheckResult,
  teiBreaker: BreakerSnapshot | undefined,
  fallbackDurationMs: number,
): DeepHealthSubsystem {
  if (!teiCheck.configured) {
    return {
      status: "degraded",
      summary: "TEI_URL is not configured; Hybrid RAG is running lexical-only.",
      details: { configured: false, breakerState: teiBreaker?.state ?? "closed" },
    };
  }
  if (!teiCheck.healthy || (teiBreaker && teiBreaker.state !== "closed")) {
    return {
      status: "degraded",
      summary: "TEI unavailable or breaker open; Hybrid RAG degraded to lexical search.",
      details: {
        configured: true,
        reachable: teiCheck.healthy,
        latencyMs: teiCheck.latencyMs,
        breakerState: teiBreaker?.state ?? "closed",
        fallbackDurationSeconds: Math.round(fallbackDurationMs / 1_000),
      },
    };
  }
  return {
    status: "healthy",
    summary: "TEI embeddings endpoint reachable.",
    details: {
      configured: true,
      reachable: true,
      latencyMs: teiCheck.latencyMs,
      breakerState: "closed",
    },
  };
}

function buildPgBossSubsystem(queueStatus: PgBossQueueStatus): DeepHealthSubsystem {
  if (!queueStatus.schemaReady) {
    return {
      status: "degraded",
      summary: "pg-boss schema has not been initialized yet by the worker.",
      details: {
        schemaReady: false,
        workerHeartbeatPresent: queueStatus.workerHeartbeat.present,
        dlqCount: queueStatus.dlqCount,
      },
    };
  }
  if (queueStatus.workerHeartbeat.stale) {
    return {
      status: "degraded",
      summary: "pg-boss worker heartbeat is stale (>5m).",
      details: {
        schemaReady: true,
        workerHeartbeatPresent: true,
        heartbeatAgeSeconds:
          queueStatus.workerHeartbeat.ageMs !== null
            ? Math.round(queueStatus.workerHeartbeat.ageMs / 1_000)
            : null,
        dlqCount: queueStatus.dlqCount,
        staleThresholdSeconds: WORKER_STALE_THRESHOLD_MS / 1_000,
      },
    };
  }
  if (!queueStatus.workerHeartbeat.present) {
    return {
      status: "degraded",
      summary: "pg-boss worker heartbeat has not been recorded yet.",
      details: {
        schemaReady: true,
        workerHeartbeatPresent: false,
        dlqCount: queueStatus.dlqCount,
      },
    };
  }
  if (queueStatus.dlqCount > 0) {
    return {
      status: "degraded",
      summary: `${queueStatus.dlqCount} failed job(s) waiting in DLQ.`,
      details: {
        schemaReady: true,
        workerHeartbeatPresent: true,
        heartbeatAgeSeconds:
          queueStatus.workerHeartbeat.ageMs !== null
            ? Math.round(queueStatus.workerHeartbeat.ageMs / 1_000)
            : null,
        dlqCount: queueStatus.dlqCount,
      },
    };
  }
  return {
    status: "healthy",
    summary: "pg-boss worker active and DLQ empty.",
    details: {
      schemaReady: true,
      workerHeartbeatPresent: true,
      heartbeatAgeSeconds:
        queueStatus.workerHeartbeat.ageMs !== null
          ? Math.round(queueStatus.workerHeartbeat.ageMs / 1_000)
          : null,
      dlqCount: 0,
    },
  };
}

function buildBreakersSubsystem(breakers: readonly BreakerSnapshot[]): DeepHealthSubsystem {
  const nonClosed = breakers.filter((b) => b.state !== "closed");
  if (nonClosed.length > 0) {
    return {
      status: "degraded",
      summary: `Non-closed breaker(s): ${nonClosed.map((b) => `${b.breakerKey}=${b.state}`).join(", ")}.`,
      details: {
        total: breakers.length,
        nonClosedCount: nonClosed.length,
      },
    };
  }
  return {
    status: "healthy",
    summary: "All circuit breakers closed.",
    details: {
      total: breakers.length,
      nonClosedCount: 0,
    },
  };
}

function buildSpendSubsystem(spend: DailySpendSummary): DeepHealthSubsystem {
  if (spend.utilizationPct >= 100) {
    return {
      status: "degraded",
      summary: `Daily UTC spend hit ${spend.utilizationPct.toFixed(1)}% ($${spend.totalUsd.toFixed(2)} / $${spend.budgetUsd.toFixed(2)}).`,
      details: {
        utcDate: spend.utcDate,
        spendUsd: Number(spend.totalUsd.toFixed(4)),
        budgetUsd: spend.budgetUsd,
        utilizationPct: spend.utilizationPct,
      },
    };
  }
  if (spend.utilizationPct >= 80) {
    return {
      status: "degraded",
      summary: `Daily UTC spend in soft_shed (${spend.utilizationPct.toFixed(1)}% of $${spend.budgetUsd.toFixed(2)}).`,
      details: {
        utcDate: spend.utcDate,
        spendUsd: Number(spend.totalUsd.toFixed(4)),
        budgetUsd: spend.budgetUsd,
        utilizationPct: spend.utilizationPct,
      },
    };
  }
  return {
    status: "healthy",
    summary: `Daily UTC spend nominal (${spend.utilizationPct.toFixed(1)}%).`,
    details: {
      utcDate: spend.utcDate,
      spendUsd: Number(spend.totalUsd.toFixed(4)),
      budgetUsd: spend.budgetUsd,
      utilizationPct: spend.utilizationPct,
    },
  };
}

function buildDiskSubsystem(disk: DiskUsageInfo): DeepHealthSubsystem {
  const details = {
    path: disk.path,
    totalBytes: disk.totalBytes,
    freeBytes: disk.freeBytes,
    usedPct: disk.usedPct,
    freePct: disk.freePct,
  };
  if (disk.usedPct > DISK_USED_UNHEALTHY_PCT) {
    return {
      status: "unhealthy",
      summary: `Disk critically full (${disk.freePct.toFixed(1)}% free).`,
      details,
    };
  }
  if (disk.usedPct > DISK_USED_ALERT_PCT) {
    return {
      status: "degraded",
      summary: `Disk usage above ${DISK_USED_ALERT_PCT}% (${disk.freePct.toFixed(1)}% free).`,
      details,
    };
  }
  return {
    status: "healthy",
    summary: `Disk free space nominal (${disk.freePct.toFixed(1)}% free).`,
    details,
  };
}

export async function collectOpsSnapshot(deps: OpsMonitorDeps): Promise<CollectedOpsSnapshot> {
  const now = deps.now ?? new Date();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const checkTei = deps.checkTeiHealth ?? (() => checkRuntimeTeiHealth(1_500));
  const checkDisk = deps.getDiskUsage ?? (() => readHostDiskUsage(deps.diskPath));

  const [dbHealth, teiCheck, disk, breakers, aiStatus, spend, telemetry24h, queueStatus] =
    await Promise.all([
      checkDatabaseHealth(deps.pool, 2_000),
      checkTei(),
      checkDisk().catch(
        (): DiskUsageInfo => ({
          path: deps.diskPath ?? process.cwd(),
          totalBytes: 0,
          freeBytes: 0,
          usedPct: 0,
          freePct: 0,
        }),
      ),
      listCircuitBreakers(deps.db).catch((): BreakerSnapshot[] => []),
      getPublicGlobalAiStatus(deps.db, quotaConfig, now).catch(
        (): GlobalAiStatusSummary => ({
          state: "ok",
          reason: null,
          resetAtIso: null,
          retryAfterSeconds: null,
        }),
      ),
      getDailySpendSummary(deps.db, quotaConfig, now).catch(
        (): DailySpendSummary => ({
          utcDate: now.toISOString().slice(0, 10),
          lithosaiUsd: 0,
          parallelUsd: 0,
          totalUsd: 0,
          budgetUsd: quotaConfig.globalDailyAiBudgetUsd,
          utilizationPct: 0,
        }),
      ),
      getTelemetrySummary24h(deps.db, now).catch(
        (): TelemetrySummary24h => ({
          callCount: 0,
          errorCount: 0,
          promptTokens: 0,
          cachedTokens: 0,
          completionTokens: 0,
          reasoningTokens: 0,
          costUsd: 0,
          multiTurnCalls: 0,
          multiTurnCacheHitPct: null,
          ttfbP50Ms: null,
          ttfbP95Ms: null,
          ttltP50Ms: null,
          ttltP95Ms: null,
          recentLithosaiAuth401: false,
        }),
      ),
      getPgBossQueueStatus(deps.db, now).catch(
        (): PgBossQueueStatus => ({
          schemaReady: false,
          workerHeartbeat: { present: false, lastSeenAt: null, ageMs: null, stale: false },
          queues: [],
          dlqCount: 0,
          dlqJobs: [],
        }),
      ),
    ]);

  const byKey = new Map(breakers.map((b) => [b.breakerKey, b]));
  const teiBreaker = byKey.get("tei_local");
  const billingBreaker = byKey.get("lithosai_billing_402");
  const teiFallbackDurationMs =
    teiBreaker && teiBreaker.state !== "closed" && teiBreaker.openedAt
      ? Math.max(0, now.getTime() - Date.parse(teiBreaker.openedAt))
      : 0;

  const postgresSub: DeepHealthSubsystem = dbHealth.ok
    ? {
        status: "healthy",
        summary: "PostgreSQL reachable.",
        details: { latencyMs: dbHealth.latencyMs },
      }
    : {
        status: "unhealthy",
        summary: "PostgreSQL health probe failed.",
        details: { latencyMs: dbHealth.latencyMs },
      };

  const teiSub = buildTeiSubsystem(teiCheck, teiBreaker, teiFallbackDurationMs);
  const pgBossSub = buildPgBossSubsystem(queueStatus);
  const breakersSub = buildBreakersSubsystem(breakers);
  const spendSub = buildSpendSubsystem(spend);
  const diskSub = buildDiskSubsystem(disk);

  const overall = worstStatus([
    postgresSub.status,
    teiSub.status,
    pgBossSub.status,
    breakersSub.status,
    spendSub.status,
    diskSub.status,
  ]);

  const health: DeepHealthReport = {
    status: overall,
    checkedAt: now.toISOString(),
    subsystems: {
      postgres: postgresSub,
      tei: teiSub,
      pgBoss: pgBossSub,
      circuitBreakers: breakersSub,
      dailySpend: spendSub,
      disk: diskSub,
    },
  };

  const alertSnapshot: OpsAlertSnapshot = {
    now,
    lithosaiBillingLatched: billingBreaker?.state === "open",
    lithosaiRecentAuth401: telemetry24h.recentLithosaiAuth401,
    dailySpendUtilizationPct: spend.utilizationPct,
    dailySpendUsd: spend.totalUsd,
    dailyBudgetUsd: spend.budgetUsd,
    multiTurnCalls24h: telemetry24h.multiTurnCalls,
    multiTurnCacheHitPct24h: telemetry24h.multiTurnCacheHitPct,
    dlqCount: queueStatus.dlqCount,
    workerHeartbeatPresent: queueStatus.workerHeartbeat.present,
    workerHeartbeatAgeMs: queueStatus.workerHeartbeat.ageMs,
    teiFallbackDurationMs,
    diskUsedPct: disk.usedPct,
  };

  return {
    checkedAt: now.toISOString(),
    health,
    alertSnapshot,
    aiStatus,
    breakers,
    spend,
    telemetry24h,
    queueStatus,
  };
}

export async function loadOpsDashboardPayload(deps: OpsMonitorDeps): Promise<OpsDashboardPayload> {
  const now = deps.now ?? new Date();
  const [snapshot, alerts, dailyRollups] = await Promise.all([
    collectOpsSnapshot({ ...deps, now }),
    listOpsAlertStates(deps.db),
    listDailyTelemetryRollups(deps.db, 14, now),
  ]);
  return {
    ...snapshot,
    alerts,
    dailyRollups,
  };
}

export async function evaluateAndDispatchOpsAlerts(
  deps: OpsMonitorDeps,
): Promise<SyncAlertsResult> {
  const now = deps.now ?? new Date();
  const logger = deps.logger ?? getRuntimeLogger();
  const webhookPort =
    deps.webhookPort !== undefined ? deps.webhookPort : createJsonAlertWebhookAdapter({ logger });
  const snapshot = await collectOpsSnapshot({ ...deps, now });
  return syncAndDispatchAlerts(deps.db, snapshot.alertSnapshot, webhookPort, now, logger);
}

export const OPS_THRESHOLDS = {
  cacheHitMinPct: CACHE_HIT_MIN_PCT,
  workerStaleSeconds: WORKER_STALE_THRESHOLD_MS / 1_000,
  teiFallbackSeconds: TEI_FALLBACK_ALERT_THRESHOLD_MS / 1_000,
  diskAlertPct: DISK_USED_ALERT_PCT,
} as const;
