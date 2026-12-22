import type { GlobalBudgetState, QuotaConfig } from "./types";

export const DEFAULT_GLOBAL_DAILY_AI_BUDGET_USD = 25;
export const GLOBAL_BUDGET_SOFT_SHED_RATIO = 0.8;
export const DEFAULT_LEARNER_TUTOR_BURST_LIMIT_5M = 8;
export const TUTOR_BURST_WINDOW_MS = 5 * 60 * 1_000;
export const DEFAULT_LEARNER_TUTOR_DAILY_LIMIT = 120;
export const DEFAULT_LEARNER_PARALLEL_DAILY_LIMIT = 40;
export const DEFAULT_LEARNER_EXTRACTION_DAILY_LIMIT = 20;
export const DEFAULT_STREAM_HEARTBEAT_SECONDS = 15;
export const DEFAULT_STREAM_LEASE_TTL_SECONDS = 210;
export const STREAM_LEASE_RETRY_AFTER_SECONDS = 5;
export const DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE = 30;
export const UNAUTH_IP_WINDOW_MS = 60 * 1_000;
export const DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES = 10_000;

/**
 * Parallel v1 pricing:
 * - Search: $1 / 1K requests base (1_000n micro-USD covering up to 10 results)
 *   + $0.10 / 1K (100n micro-USD) per extra result beyond 10.
 * - Extract: $1 / 1K URLs (1_000n micro-USD × URL count).
 */
export const PARALLEL_SEARCH_BASE_COST_MICRO_USD = 1_000n;
export const PARALLEL_SEARCH_EXTRA_RESULT_COST_MICRO_USD = 100n;
export const PARALLEL_EXTRACT_PER_URL_COST_MICRO_USD = 1_000n;

export function computeParallelSearchCostMicroUsd(resultCount = 0): bigint {
  const extraResults = Math.max(0, Math.floor(resultCount) - 10);
  return (
    PARALLEL_SEARCH_BASE_COST_MICRO_USD +
    BigInt(extraResults) * PARALLEL_SEARCH_EXTRA_RESULT_COST_MICRO_USD
  );
}

export function computeParallelExtractCostMicroUsd(urlCount = 1): bigint {
  const billedUrls = Math.max(0, Math.floor(urlCount));
  return BigInt(billedUrls) * PARALLEL_EXTRACT_PER_URL_COST_MICRO_USD;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw || raw.trim().length === 0) return fallback;
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return parsed;
}

function parseNonNegativeFloat(raw: string | undefined, fallback: number): number {
  if (!raw || raw.trim().length === 0) return fallback;
  const parsed = Number.parseFloat(raw.trim());
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return parsed;
}

export function parseAdminWorkosUserIds(raw: string | undefined): ReadonlySet<string> {
  if (!raw) return new Set();
  const ids = raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
  return new Set(ids);
}

export function parseQuotaConfig(env: Readonly<Record<string, string | undefined>>): QuotaConfig {
  return {
    globalDailyAiBudgetUsd: parseNonNegativeFloat(
      env.GLOBAL_DAILY_AI_BUDGET_USD,
      DEFAULT_GLOBAL_DAILY_AI_BUDGET_USD,
    ),
    tutorBurstLimit5m: parsePositiveInt(
      env.LEARNER_TUTOR_BURST_LIMIT_5M,
      DEFAULT_LEARNER_TUTOR_BURST_LIMIT_5M,
    ),
    tutorDailyLimit: parsePositiveInt(
      env.LEARNER_TUTOR_DAILY_LIMIT,
      DEFAULT_LEARNER_TUTOR_DAILY_LIMIT,
    ),
    parallelDailyLimit: parsePositiveInt(
      env.LEARNER_PARALLEL_DAILY_LIMIT,
      DEFAULT_LEARNER_PARALLEL_DAILY_LIMIT,
    ),
    extractionDailyLimit: parsePositiveInt(
      env.LEARNER_EXTRACTION_DAILY_LIMIT,
      DEFAULT_LEARNER_EXTRACTION_DAILY_LIMIT,
    ),
    streamHeartbeatSeconds: parsePositiveInt(
      env.LEARNER_STREAM_HEARTBEAT_SECONDS,
      DEFAULT_STREAM_HEARTBEAT_SECONDS,
    ),
    streamLeaseTtlSeconds: parsePositiveInt(
      env.LEARNER_STREAM_LEASE_TTL_SECONDS,
      DEFAULT_STREAM_LEASE_TTL_SECONDS,
    ),
    unauthIpRateLimitPerMinute: parsePositiveInt(
      env.UNAUTH_IP_RATE_LIMIT_PER_MINUTE,
      DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE,
    ),
    unauthIpLruMaxEntries: parsePositiveInt(
      env.UNAUTH_IP_LRU_MAX_ENTRIES,
      DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES,
    ),
    adminWorkosUserIds: parseAdminWorkosUserIds(env.ADMIN_WORKOS_USER_IDS),
  };
}

export function isOperatorWorkosUserId(
  workosUserId: string,
  config: Pick<QuotaConfig, "adminWorkosUserIds">,
): boolean {
  return workosUserId.length > 0 && config.adminWorkosUserIds.has(workosUserId);
}

export function formatUtcDate(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function nextUtcMidnightDate(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
}

export function nextUtcMidnightIso(now: Date): string {
  return nextUtcMidnightDate(now).toISOString();
}

export function secondsUntilNextUtcMidnight(now: Date): number {
  const deltaMs = nextUtcMidnightDate(now).getTime() - now.getTime();
  return Math.max(1, Math.ceil(deltaMs / 1_000));
}

export function usdToMicroUsd(usd: number): bigint {
  if (!Number.isFinite(usd) || usd <= 0) return 0n;
  return BigInt(Math.round(usd * 1_000_000));
}

export function microUsdToUsd(microUsd: bigint): number {
  return Number(microUsd) / 1_000_000;
}

/**
 * Exact BigInt threshold evaluation against daily UTC USD budget:
 * - >= 100% -> "open" (blocks live AI/search until 00:00 UTC or operator override)
 * - >= 80%  -> "soft_shed" (defers async memory extractions, Tutor stays online)
 * - < 80%   -> "closed"
 */
export function computeGlobalBudgetState(
  spendMicroUsd: bigint,
  budgetMicroUsd: bigint,
): GlobalBudgetState {
  if (budgetMicroUsd <= 0n) {
    return "open";
  }
  const safeSpend = spendMicroUsd < 0n ? 0n : spendMicroUsd;
  if (safeSpend * 100n >= budgetMicroUsd * 100n) {
    return "open";
  }
  if (safeSpend * 100n >= budgetMicroUsd * 80n) {
    return "soft_shed";
  }
  return "closed";
}
