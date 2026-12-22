import type { AlertPayload, AlertSeverity } from "@/core/ports/alert-webhook";

export const ALERT_COOLDOWN_MS = 15 * 60 * 1_000;
export const WORKER_STALE_THRESHOLD_MS = 5 * 60 * 1_000;
export const TEI_FALLBACK_ALERT_THRESHOLD_MS = 5 * 60 * 1_000;
export const CACHE_HIT_MIN_PCT = 60;
export const DISK_USED_ALERT_PCT = 85;
export const DISK_USED_UNHEALTHY_PCT = 95;

export const OPS_ALERT_KEYS = [
  "lithosai_billing_402",
  "lithosai_auth_401",
  "daily_spend_80",
  "daily_spend_100",
  "cache_hit_low_24h",
  "pgboss_dlq",
  "worker_stale",
  "tei_fallback_sustained",
  "disk_usage_high",
] as const;
export type OpsAlertKey = (typeof OPS_ALERT_KEYS)[number];

export interface OpsAlertSnapshot {
  readonly now: Date;
  readonly lithosaiBillingLatched: boolean;
  readonly lithosaiRecentAuth401: boolean;
  readonly dailySpendUtilizationPct: number;
  readonly dailySpendUsd: number;
  readonly dailyBudgetUsd: number;
  readonly multiTurnCalls24h: number;
  readonly multiTurnCacheHitPct24h: number | null;
  readonly dlqCount: number;
  readonly workerHeartbeatPresent: boolean;
  readonly workerHeartbeatAgeMs: number | null;
  readonly teiFallbackDurationMs: number;
  readonly diskUsedPct: number;
}

export interface AlertConditionEvaluation {
  readonly alertKey: OpsAlertKey;
  readonly firing: boolean;
  readonly severity: Exclude<AlertSeverity, "recovery">;
  readonly title: string;
  readonly summary: string;
  readonly recoverySummary: string;
  readonly details: Record<string, string | number | boolean>;
}

export interface OpsAlertStateRecord {
  readonly alertKey: string;
  readonly active: boolean;
  readonly severity: AlertSeverity;
  readonly lastFiredAt: Date | null;
  readonly lastRecoveredAt: Date | null;
  readonly fireCount: number;
}

export type AlertTransition = "fire" | "suppress" | "recover" | "noop";

export function evaluateAlertConditions(snapshot: OpsAlertSnapshot): AlertConditionEvaluation[] {
  const spendRounded = Number(snapshot.dailySpendUsd.toFixed(2));
  const utilRounded = Number(snapshot.dailySpendUtilizationPct.toFixed(1));
  const diskRounded = Number(snapshot.diskUsedPct.toFixed(1));
  const cacheHitVal =
    snapshot.multiTurnCacheHitPct24h !== null
      ? Number(snapshot.multiTurnCacheHitPct24h.toFixed(1))
      : null;
  const workerAgeSeconds =
    snapshot.workerHeartbeatAgeMs !== null
      ? Math.round(snapshot.workerHeartbeatAgeMs / 1_000)
      : null;
  const teiFallbackSeconds = Math.round(snapshot.teiFallbackDurationMs / 1_000);

  return [
    {
      alertKey: "lithosai_billing_402",
      firing: snapshot.lithosaiBillingLatched,
      severity: "P1",
      title: "LithosAI billing latch open (HTTP 402)",
      summary:
        "Tutor and background extraction are paused until billing is restored and Test & Resume succeeds.",
      recoverySummary: "LithosAI billing latch cleared and service resumed.",
      details: { latched: snapshot.lithosaiBillingLatched },
    },
    {
      alertKey: "lithosai_auth_401",
      firing: snapshot.lithosaiRecentAuth401,
      severity: "P1",
      title: "LithosAI authentication failure (HTTP 401)",
      summary: "Recent LithosAI requests returned HTTP 401 unauthorized; verify LITHOSAI_API_KEY.",
      recoverySummary: "LithosAI authentication succeeded again.",
      details: { recentAuth401: snapshot.lithosaiRecentAuth401 },
    },
    {
      alertKey: "daily_spend_80",
      firing: snapshot.dailySpendUtilizationPct >= 80,
      severity: "P2",
      title: "Global daily AI spend crossed 80% (soft_shed)",
      summary: `Daily UTC spend reached $${spendRounded} / $${snapshot.dailyBudgetUsd} (${utilRounded}%); async memory extraction is deferred.`,
      recoverySummary: `Daily UTC spend returned below 80% ($${spendRounded} / $${snapshot.dailyBudgetUsd}).`,
      details: {
        spendUsd: spendRounded,
        budgetUsd: snapshot.dailyBudgetUsd,
        utilizationPct: utilRounded,
      },
    },
    {
      alertKey: "daily_spend_100",
      firing: snapshot.dailySpendUtilizationPct >= 100,
      severity: "P1",
      title: "Global daily AI spend hit 100% (breaker open)",
      summary: `Daily UTC spend reached $${spendRounded} / $${snapshot.dailyBudgetUsd} (${utilRounded}%); live Tutor/Parallel calls return 503 until 00:00 UTC.`,
      recoverySummary: `Daily UTC spend breaker cleared ($${spendRounded} / $${snapshot.dailyBudgetUsd}).`,
      details: {
        spendUsd: spendRounded,
        budgetUsd: snapshot.dailyBudgetUsd,
        utilizationPct: utilRounded,
      },
    },
    {
      alertKey: "cache_hit_low_24h",
      firing:
        snapshot.multiTurnCalls24h >= 10 &&
        snapshot.multiTurnCacheHitPct24h !== null &&
        snapshot.multiTurnCacheHitPct24h < CACHE_HIT_MIN_PCT,
      severity: "P2",
      title: "24h multi-turn prefix cache-hit dropped below 60%",
      summary: `Multi-turn (turn >= 2) prefix cache hit is ${cacheHitVal ?? 0}% across ${snapshot.multiTurnCalls24h} calls in the last 24h.`,
      recoverySummary: `Multi-turn prefix cache hit recovered to ${cacheHitVal ?? 0}%.`,
      details: {
        multiTurnCalls24h: snapshot.multiTurnCalls24h,
        cacheHitPct24h: cacheHitVal ?? 0,
      },
    },
    {
      alertKey: "pgboss_dlq",
      firing: snapshot.dlqCount > 0,
      severity: "P2",
      title: "pg-boss dead-letter queue has failed jobs",
      summary: `${snapshot.dlqCount} job(s) are sitting in learner-session-extract-dlq.`,
      recoverySummary: "pg-boss dead-letter queue is empty.",
      details: { dlqCount: snapshot.dlqCount },
    },
    {
      alertKey: "worker_stale",
      firing:
        snapshot.workerHeartbeatPresent &&
        snapshot.workerHeartbeatAgeMs !== null &&
        snapshot.workerHeartbeatAgeMs > WORKER_STALE_THRESHOLD_MS,
      severity: "P1",
      title: "pg-boss worker heartbeat stale (>5m)",
      summary: `Worker heartbeat is ${workerAgeSeconds ?? -1}s old (threshold ${WORKER_STALE_THRESHOLD_MS / 1_000}s).`,
      recoverySummary: "pg-boss worker heartbeat resumed.",
      details: {
        heartbeatAgeSeconds: workerAgeSeconds ?? -1,
      },
    },
    {
      alertKey: "tei_fallback_sustained",
      firing: snapshot.teiFallbackDurationMs > TEI_FALLBACK_ALERT_THRESHOLD_MS,
      severity: "P2",
      title: "TEI embeddings fallback sustained (>5m)",
      summary: `Hybrid RAG has been running lexical-only fallback for ${teiFallbackSeconds}s.`,
      recoverySummary: "TEI embeddings endpoint recovered and closed its breaker.",
      details: {
        fallbackDurationSeconds: teiFallbackSeconds,
      },
    },
    {
      alertKey: "disk_usage_high",
      firing: snapshot.diskUsedPct > DISK_USED_ALERT_PCT,
      severity: "P2",
      title: "VPS disk usage exceeded 85%",
      summary: `Disk usage is ${diskRounded}% (alert threshold ${DISK_USED_ALERT_PCT}%).`,
      recoverySummary: `VPS disk usage recovered to ${diskRounded}%.`,
      details: {
        diskUsedPct: diskRounded,
      },
    },
  ];
}

export function decideAlertTransition(
  prevState: OpsAlertStateRecord | null,
  condition: AlertConditionEvaluation,
  now: Date,
  cooldownMs: number = ALERT_COOLDOWN_MS,
): AlertTransition {
  if (condition.firing) {
    if (!prevState?.active) {
      return "fire";
    }
    if (!prevState.lastFiredAt) {
      return "fire";
    }
    return now.getTime() - prevState.lastFiredAt.getTime() >= cooldownMs ? "fire" : "suppress";
  }

  if (prevState?.active) {
    return "recover";
  }
  return "noop";
}

export function buildAlertPayload(
  condition: AlertConditionEvaluation,
  transition: "fire" | "recover",
  now: Date,
): AlertPayload {
  if (transition === "recover") {
    return {
      alertKey: condition.alertKey,
      severity: "recovery",
      title: `Recovered: ${condition.title}`,
      summary: condition.recoverySummary,
      occurredAt: now.toISOString(),
      details: condition.details,
    };
  }
  return {
    alertKey: condition.alertKey,
    severity: condition.severity,
    title: condition.title,
    summary: condition.summary,
    occurredAt: now.toISOString(),
    details: condition.details,
  };
}
