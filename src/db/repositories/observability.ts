import { asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import {
  buildAlertPayload,
  decideAlertTransition,
  evaluateAlertConditions,
  type OpsAlertSnapshot,
  type OpsAlertStateRecord,
  WORKER_STALE_THRESHOLD_MS,
} from "@/core/observability/alerts";
import type { StructuredLogger } from "@/core/observability/logger";
import type { AiCallTelemetryRecordInput } from "@/core/observability/types";
import type { AlertSeverity, AlertWebhookPort } from "@/core/ports/alert-webhook";
import { formatUtcDate, microUsdToUsd, usdToMicroUsd } from "@/core/quotas/config";
import type { BreakerKey, BreakerState, QuotaConfig } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  aiCallTelemetry,
  aiTelemetryDaily,
  globalDailyAiSpend,
  opsAlertStates,
  opsServiceHeartbeats,
  systemCircuitBreakers,
} from "@/db/schema";

const DEFAULT_RETENTION_DAYS = 90;
const EXTRACTION_DLQ_NAME = "learner-session-extract-dlq";
const AUTH_401_LOOKBACK_MS = 15 * 60 * 1_000;

export async function recordAiCallTelemetry(
  db: AppDb,
  input: AiCallTelemetryRecordInput,
): Promise<void> {
  const safePrompt = Math.max(0, Math.round(input.promptTokens));
  const safeCached = Math.min(safePrompt, Math.max(0, Math.round(input.cachedTokens)));
  const safeCompletion = Math.max(0, Math.round(input.completionTokens));
  const safeReasoning = Math.max(0, Math.round(input.reasoningTokens));
  const safeCost = input.costMicroUsd > 0n ? input.costMicroUsd : 0n;
  const safeAttempt = Math.max(1, Math.round(input.attemptNumber));
  const safeTurnIndex =
    input.turnIndex !== null && input.turnIndex >= 1 ? Math.round(input.turnIndex) : null;
  const safeTtfb = input.ttfbMs !== null ? Math.max(0, Math.round(input.ttfbMs)) : null;
  const safeTtlt = input.ttltMs !== null ? Math.max(0, Math.round(input.ttltMs)) : null;
  const safeErrorClass = input.errorClass ? input.errorClass.slice(0, 80) : null;

  await db.insert(aiCallTelemetry).values({
    provider: input.provider,
    purpose: input.purpose,
    model: input.model.slice(0, 120),
    turnIndex: safeTurnIndex,
    attemptNumber: safeAttempt,
    outcome: input.outcome,
    httpStatus: input.httpStatus,
    errorClass: safeErrorClass,
    promptTokens: safePrompt,
    cachedTokens: safeCached,
    completionTokens: safeCompletion,
    reasoningTokens: safeReasoning,
    costMicroUsd: safeCost,
    ttfbMs: safeTtfb,
    ttltMs: safeTtlt,
    occurredAt: input.occurredAt ?? new Date(),
  });
}

export interface RollupAndPruneResult {
  readonly rolledUpGroups: number;
  readonly prunedRows: number;
  readonly cutoffIso: string;
}

/**
 * Aggregates raw `ai_call_telemetry` rows into indefinite `ai_telemetry_daily` rollups
 * (idempotent upsert, including multi-turn `turn_index >= 2` prefix cache hit % and
 * p50/p95 TTFB/TTLT latencies), THEN prunes raw rows strictly older than `retentionDays`
 * inside the exact same transaction so unaggregated data is never lost.
 */
export async function runTelemetryRollupAndPrune(
  db: AppDb,
  options: { readonly now?: Date; readonly retentionDays?: number } = {},
): Promise<RollupAndPruneResult> {
  const now = options.now ?? new Date();
  const retentionDays = Math.max(1, options.retentionDays ?? DEFAULT_RETENTION_DAYS);
  const cutoff = new Date(now.getTime() - retentionDays * 86_400_000);
  const cutoffIso = cutoff.toISOString();

  return db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended('intercept:telemetry_rollup', 0))`,
    );

    const upsertRes = await tx.execute<{ utc_date: string }>(sql`
      INSERT INTO ai_telemetry_daily (
        utc_date,
        provider,
        purpose,
        model,
        call_count,
        error_count,
        prompt_tokens,
        cached_tokens,
        completion_tokens,
        reasoning_tokens,
        cost_microusd,
        multi_turn_calls,
        multi_turn_prompt_tokens,
        multi_turn_cached_tokens,
        multi_turn_cache_hit_pct,
        ttfb_p50_ms,
        ttfb_p95_ms,
        ttlt_p50_ms,
        ttlt_p95_ms,
        updated_at
      )
      SELECT
        (occurred_at AT TIME ZONE 'UTC')::date AS utc_date,
        provider,
        purpose,
        model,
        COUNT(*)::int AS call_count,
        COUNT(*) FILTER (WHERE outcome = 'error')::int AS error_count,
        COALESCE(SUM(prompt_tokens), 0)::bigint AS prompt_tokens,
        COALESCE(SUM(cached_tokens), 0)::bigint AS cached_tokens,
        COALESCE(SUM(completion_tokens), 0)::bigint AS completion_tokens,
        COALESCE(SUM(reasoning_tokens), 0)::bigint AS reasoning_tokens,
        COALESCE(SUM(cost_microusd), 0)::bigint AS cost_microusd,
        COUNT(*) FILTER (WHERE turn_index >= 2)::int AS multi_turn_calls,
        COALESCE(SUM(prompt_tokens) FILTER (WHERE turn_index >= 2), 0)::bigint AS multi_turn_prompt_tokens,
        COALESCE(SUM(cached_tokens) FILTER (WHERE turn_index >= 2), 0)::bigint AS multi_turn_cached_tokens,
        CASE
          WHEN COALESCE(SUM(prompt_tokens) FILTER (WHERE turn_index >= 2), 0) > 0
            THEN ROUND(
              (SUM(cached_tokens) FILTER (WHERE turn_index >= 2)::numeric
                / SUM(prompt_tokens) FILTER (WHERE turn_index >= 2)::numeric) * 100.0,
              2
            )::double precision
          ELSE NULL
        END AS multi_turn_cache_hit_pct,
        ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ttfb_ms))::int AS ttfb_p50_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY ttfb_ms))::int AS ttfb_p95_ms,
        ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ttlt_ms))::int AS ttlt_p50_ms,
        ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY ttlt_ms))::int AS ttlt_p95_ms,
        ${now.toISOString()}::timestamptz AS updated_at
      FROM ai_call_telemetry
      WHERE (occurred_at AT TIME ZONE 'UTC')::date IN (
        SELECT DISTINCT (occurred_at AT TIME ZONE 'UTC')::date
        FROM ai_call_telemetry
      )
      GROUP BY 1, 2, 3, 4
      ON CONFLICT (utc_date, provider, purpose, model)
      DO UPDATE SET
        call_count = EXCLUDED.call_count,
        error_count = EXCLUDED.error_count,
        prompt_tokens = EXCLUDED.prompt_tokens,
        cached_tokens = EXCLUDED.cached_tokens,
        completion_tokens = EXCLUDED.completion_tokens,
        reasoning_tokens = EXCLUDED.reasoning_tokens,
        cost_microusd = EXCLUDED.cost_microusd,
        multi_turn_calls = EXCLUDED.multi_turn_calls,
        multi_turn_prompt_tokens = EXCLUDED.multi_turn_prompt_tokens,
        multi_turn_cached_tokens = EXCLUDED.multi_turn_cached_tokens,
        multi_turn_cache_hit_pct = EXCLUDED.multi_turn_cache_hit_pct,
        ttfb_p50_ms = EXCLUDED.ttfb_p50_ms,
        ttfb_p95_ms = EXCLUDED.ttfb_p95_ms,
        ttlt_p50_ms = EXCLUDED.ttlt_p50_ms,
        ttlt_p95_ms = EXCLUDED.ttlt_p95_ms,
        updated_at = EXCLUDED.updated_at
      RETURNING utc_date::text AS utc_date
    `);

    const deletedRows = await tx
      .delete(aiCallTelemetry)
      .where(lt(aiCallTelemetry.occurredAt, cutoff))
      .returning({ id: aiCallTelemetry.id });

    return {
      rolledUpGroups: upsertRes.rows.length,
      prunedRows: deletedRows.length,
      cutoffIso,
    };
  });
}

export async function upsertServiceHeartbeat(
  db: AppDb,
  serviceKey: string,
  now: Date = new Date(),
  meta: Record<string, string | number | boolean> = {},
): Promise<void> {
  await db
    .insert(opsServiceHeartbeats)
    .values({
      serviceKey: serviceKey.slice(0, 64),
      lastSeenAt: now,
      meta,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: opsServiceHeartbeats.serviceKey,
      set: {
        lastSeenAt: now,
        meta,
        updatedAt: now,
      },
    });
}

export async function persistTransientBreakerState(
  db: AppDb,
  input: {
    readonly breakerKey: Extract<BreakerKey, "parallel_upstream" | "tei_local">;
    readonly state: BreakerState;
    readonly failureCount: number;
    readonly cooldownMs: number;
    readonly now?: Date;
  },
): Promise<void> {
  const now = input.now ?? new Date();
  await db.transaction(async (tx) => {
    const [existing] = await tx
      .select({ openedAt: systemCircuitBreakers.openedAt })
      .from(systemCircuitBreakers)
      .where(eq(systemCircuitBreakers.breakerKey, input.breakerKey))
      .limit(1);

    const openedAt = input.state === "closed" ? null : (existing?.openedAt ?? now);
    const cooldownUntil =
      input.state === "open" ? new Date(now.getTime() + input.cooldownMs) : null;

    await tx
      .insert(systemCircuitBreakers)
      .values({
        breakerKey: input.breakerKey,
        state: input.state,
        openedAt,
        cooldownUntil,
        failureCount: Math.max(0, input.failureCount),
        meta: {},
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: systemCircuitBreakers.breakerKey,
        set: {
          state: input.state,
          openedAt,
          cooldownUntil,
          failureCount: Math.max(0, input.failureCount),
          updatedAt: now,
        },
      });
  });
}

export interface QueueStateCount {
  readonly name: string;
  readonly state: string;
  readonly count: number;
}

export interface DlqJobSummary {
  readonly id: string;
  readonly name: string;
  readonly state: string;
  readonly retryCount: number;
  readonly createdOn: string;
  readonly tutorSessionId: string | null;
}

export interface PgBossQueueStatus {
  readonly schemaReady: boolean;
  readonly workerHeartbeat: {
    readonly present: boolean;
    readonly lastSeenAt: string | null;
    readonly ageMs: number | null;
    readonly stale: boolean;
  };
  readonly queues: QueueStateCount[];
  readonly dlqCount: number;
  readonly dlqJobs: DlqJobSummary[];
}

export async function getPgBossQueueStatus(
  db: AppDb,
  now: Date = new Date(),
): Promise<PgBossQueueStatus> {
  const [heartbeat] = await db
    .select()
    .from(opsServiceHeartbeats)
    .where(eq(opsServiceHeartbeats.serviceKey, "worker"))
    .limit(1);

  const ageMs = heartbeat ? Math.max(0, now.getTime() - heartbeat.lastSeenAt.getTime()) : null;
  const workerHeartbeat = {
    present: Boolean(heartbeat),
    lastSeenAt: heartbeat ? heartbeat.lastSeenAt.toISOString() : null,
    ageMs,
    stale: ageMs !== null ? ageMs > WORKER_STALE_THRESHOLD_MS : false,
  };

  const regRes = await db.execute<{ exists: boolean }>(
    sql`SELECT to_regclass('pgboss.job') IS NOT NULL AS exists`,
  );
  const schemaReady = regRes.rows[0]?.exists === true;
  if (!schemaReady) {
    return {
      schemaReady: false,
      workerHeartbeat,
      queues: [],
      dlqCount: 0,
      dlqJobs: [],
    };
  }

  const countsRes = await db.execute<{ name: string; state: string; count: number }>(sql`
    SELECT name, state::text AS state, COUNT(*)::int AS count
    FROM pgboss.job
    GROUP BY name, state
    ORDER BY name ASC, state ASC
  `);

  const dlqRes = await db.execute<{
    id: string;
    name: string;
    state: string;
    retry_count: number;
    created_on: Date | string;
    tutor_session_id: string | null;
  }>(sql`
    SELECT
      id::text AS id,
      name,
      state::text AS state,
      retry_count,
      created_on,
      CASE
        WHEN jsonb_typeof(data) = 'object' AND jsonb_typeof(data->'tutorSessionId') = 'string'
          THEN data->>'tutorSessionId'
        ELSE NULL
      END AS tutor_session_id
    FROM pgboss.job
    WHERE name = ${EXTRACTION_DLQ_NAME}
      AND state::text IN ('created', 'retry', 'active', 'failed')
    ORDER BY created_on DESC
    LIMIT 20
  `);

  const dlqCount = countsRes.rows
    .filter(
      (row) =>
        row.name === EXTRACTION_DLQ_NAME &&
        (row.state === "created" ||
          row.state === "retry" ||
          row.state === "active" ||
          row.state === "failed"),
    )
    .reduce((sum, row) => sum + Number(row.count), 0);

  return {
    schemaReady: true,
    workerHeartbeat,
    queues: countsRes.rows.map((r) => ({
      name: r.name,
      state: r.state,
      count: Number(r.count),
    })),
    dlqCount,
    dlqJobs: dlqRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      state: r.state,
      retryCount: Number(r.retry_count),
      createdOn: new Date(r.created_on).toISOString(),
      tutorSessionId: r.tutor_session_id,
    })),
  };
}

export interface TelemetrySummary24h {
  readonly callCount: number;
  readonly errorCount: number;
  readonly promptTokens: number;
  readonly cachedTokens: number;
  readonly completionTokens: number;
  readonly reasoningTokens: number;
  readonly costUsd: number;
  readonly multiTurnCalls: number;
  readonly multiTurnCacheHitPct: number | null;
  readonly ttfbP50Ms: number | null;
  readonly ttfbP95Ms: number | null;
  readonly ttltP50Ms: number | null;
  readonly ttltP95Ms: number | null;
  readonly recentLithosaiAuth401: boolean;
}

export async function getTelemetrySummary24h(
  db: AppDb,
  now: Date = new Date(),
): Promise<TelemetrySummary24h> {
  const since24h = new Date(now.getTime() - 24 * 60 * 60 * 1_000).toISOString();
  const since15m = new Date(now.getTime() - AUTH_401_LOOKBACK_MS).toISOString();

  const summaryRes = await db.execute<{
    call_count: number;
    error_count: number;
    prompt_tokens: string;
    cached_tokens: string;
    completion_tokens: string;
    reasoning_tokens: string;
    cost_microusd: string;
    multi_turn_calls: number;
    multi_turn_cache_hit_pct: number | null;
    ttfb_p50_ms: number | null;
    ttfb_p95_ms: number | null;
    ttlt_p50_ms: number | null;
    ttlt_p95_ms: number | null;
  }>(sql`
    SELECT
      COUNT(*)::int AS call_count,
      COUNT(*) FILTER (WHERE outcome = 'error')::int AS error_count,
      COALESCE(SUM(prompt_tokens), 0)::bigint::text AS prompt_tokens,
      COALESCE(SUM(cached_tokens), 0)::bigint::text AS cached_tokens,
      COALESCE(SUM(completion_tokens), 0)::bigint::text AS completion_tokens,
      COALESCE(SUM(reasoning_tokens), 0)::bigint::text AS reasoning_tokens,
      COALESCE(SUM(cost_microusd), 0)::bigint::text AS cost_microusd,
      COUNT(*) FILTER (WHERE provider = 'lithosai' AND turn_index >= 2)::int AS multi_turn_calls,
      CASE
        WHEN COALESCE(SUM(prompt_tokens) FILTER (WHERE provider = 'lithosai' AND turn_index >= 2), 0) > 0
          THEN ROUND(
            (SUM(cached_tokens) FILTER (WHERE provider = 'lithosai' AND turn_index >= 2)::numeric
              / SUM(prompt_tokens) FILTER (WHERE provider = 'lithosai' AND turn_index >= 2)::numeric) * 100.0,
            2
          )::double precision
        ELSE NULL
      END AS multi_turn_cache_hit_pct,
      ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ttfb_ms))::int AS ttfb_p50_ms,
      ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY ttfb_ms))::int AS ttfb_p95_ms,
      ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY ttlt_ms))::int AS ttlt_p50_ms,
      ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY ttlt_ms))::int AS ttlt_p95_ms
    FROM ai_call_telemetry
    WHERE occurred_at >= ${since24h}::timestamptz
  `);

  const auth401Res = await db.execute<{ latest_401: Date | null; latest_ok: Date | null }>(sql`
    SELECT
      MAX(occurred_at) FILTER (WHERE http_status = 401) AS latest_401,
      MAX(occurred_at) FILTER (WHERE outcome = 'ok' AND http_status BETWEEN 200 AND 299) AS latest_ok
    FROM ai_call_telemetry
    WHERE provider = 'lithosai'
      AND occurred_at >= ${since15m}::timestamptz
  `);

  const row = summaryRes.rows[0];
  const authRow = auth401Res.rows[0];
  const latest401 = authRow?.latest_401 ? new Date(authRow.latest_401).getTime() : null;
  const latestOk = authRow?.latest_ok ? new Date(authRow.latest_ok).getTime() : null;
  const recentLithosaiAuth401 = latest401 !== null && (latestOk === null || latest401 > latestOk);

  return {
    callCount: Number(row?.call_count ?? 0),
    errorCount: Number(row?.error_count ?? 0),
    promptTokens: Number(row?.prompt_tokens ?? "0"),
    cachedTokens: Number(row?.cached_tokens ?? "0"),
    completionTokens: Number(row?.completion_tokens ?? "0"),
    reasoningTokens: Number(row?.reasoning_tokens ?? "0"),
    costUsd: microUsdToUsd(BigInt(row?.cost_microusd ?? "0")),
    multiTurnCalls: Number(row?.multi_turn_calls ?? 0),
    multiTurnCacheHitPct:
      row?.multi_turn_cache_hit_pct !== null && row?.multi_turn_cache_hit_pct !== undefined
        ? Number(row.multi_turn_cache_hit_pct)
        : null,
    ttfbP50Ms: row?.ttfb_p50_ms ?? null,
    ttfbP95Ms: row?.ttfb_p95_ms ?? null,
    ttltP50Ms: row?.ttlt_p50_ms ?? null,
    ttltP95Ms: row?.ttlt_p95_ms ?? null,
    recentLithosaiAuth401,
  };
}

export interface DailyTelemetryRollupDto {
  readonly utcDate: string;
  readonly provider: string;
  readonly purpose: string;
  readonly model: string;
  readonly callCount: number;
  readonly errorCount: number;
  readonly promptTokens: number;
  readonly cachedTokens: number;
  readonly completionTokens: number;
  readonly reasoningTokens: number;
  readonly costUsd: number;
  readonly multiTurnCalls: number;
  readonly multiTurnCacheHitPct: number | null;
  readonly ttfbP50Ms: number | null;
  readonly ttfbP95Ms: number | null;
  readonly ttltP50Ms: number | null;
  readonly ttltP95Ms: number | null;
}

export async function listDailyTelemetryRollups(
  db: AppDb,
  days = 14,
  now: Date = new Date(),
): Promise<DailyTelemetryRollupDto[]> {
  const startDate = formatUtcDate(new Date(now.getTime() - Math.max(1, days) * 86_400_000));
  const rows = await db
    .select()
    .from(aiTelemetryDaily)
    .where(gte(aiTelemetryDaily.utcDate, startDate))
    .orderBy(
      desc(aiTelemetryDaily.utcDate),
      asc(aiTelemetryDaily.provider),
      asc(aiTelemetryDaily.purpose),
    );

  return rows.map((row) => ({
    utcDate: row.utcDate,
    provider: row.provider,
    purpose: row.purpose,
    model: row.model,
    callCount: row.callCount,
    errorCount: row.errorCount,
    promptTokens: Number(row.promptTokens),
    cachedTokens: Number(row.cachedTokens),
    completionTokens: Number(row.completionTokens),
    reasoningTokens: Number(row.reasoningTokens),
    costUsd: microUsdToUsd(row.costMicroUsd),
    multiTurnCalls: row.multiTurnCalls,
    multiTurnCacheHitPct: row.multiTurnCacheHitPct,
    ttfbP50Ms: row.ttfbP50Ms,
    ttfbP95Ms: row.ttfbP95Ms,
    ttltP50Ms: row.ttltP50Ms,
    ttltP95Ms: row.ttltP95Ms,
  }));
}

export interface OpsAlertStateDto {
  readonly alertKey: string;
  readonly active: boolean;
  readonly severity: AlertSeverity;
  readonly lastFiredAt: string | null;
  readonly lastRecoveredAt: string | null;
  readonly lastSummary: string | null;
  readonly fireCount: number;
  readonly updatedAt: string;
}

export async function listOpsAlertStates(db: AppDb): Promise<OpsAlertStateDto[]> {
  const rows = await db
    .select()
    .from(opsAlertStates)
    .orderBy(desc(opsAlertStates.active), asc(opsAlertStates.alertKey));

  return rows.map((row) => ({
    alertKey: row.alertKey,
    active: row.active,
    severity: row.severity as AlertSeverity,
    lastFiredAt: row.lastFiredAt ? row.lastFiredAt.toISOString() : null,
    lastRecoveredAt: row.lastRecoveredAt ? row.lastRecoveredAt.toISOString() : null,
    lastSummary: row.lastSummary,
    fireCount: row.fireCount,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export interface DailySpendSummary {
  readonly utcDate: string;
  readonly lithosaiUsd: number;
  readonly parallelUsd: number;
  readonly totalUsd: number;
  readonly budgetUsd: number;
  readonly utilizationPct: number;
}

export async function getDailySpendSummary(
  db: AppDb,
  config: QuotaConfig,
  now: Date = new Date(),
): Promise<DailySpendSummary> {
  const utcDate = formatUtcDate(now);
  const [row] = await db
    .select()
    .from(globalDailyAiSpend)
    .where(eq(globalDailyAiSpend.utcDate, utcDate))
    .limit(1);

  const budgetMicroUsd = usdToMicroUsd(config.globalDailyAiBudgetUsd);
  const totalMicroUsd = row?.totalMicroUsd ?? 0n;
  const utilizationPct =
    budgetMicroUsd > 0n ? (Number(totalMicroUsd) / Number(budgetMicroUsd)) * 100 : 100;

  return {
    utcDate,
    lithosaiUsd: microUsdToUsd(row?.lithosaiMicroUsd ?? 0n),
    parallelUsd: microUsdToUsd(row?.parallelMicroUsd ?? 0n),
    totalUsd: microUsdToUsd(totalMicroUsd),
    budgetUsd: config.globalDailyAiBudgetUsd,
    utilizationPct: Number(utilizationPct.toFixed(2)),
  };
}

export interface SyncAlertsResult {
  readonly fired: string[];
  readonly recovered: string[];
  readonly suppressed: string[];
}

/**
 * Evaluates all operational alert conditions against persisted `ops_alert_states`,
 * enforces 15-minute per-key cooldown deduplication under an advisory lock, persists
 * state changes, and dispatches outbound JSON webhooks (with immediate recovery notices).
 */
export async function syncAndDispatchAlerts(
  db: AppDb,
  snapshot: OpsAlertSnapshot,
  webhookPort: AlertWebhookPort | null,
  now: Date = snapshot.now,
  logger?: StructuredLogger,
): Promise<SyncAlertsResult> {
  const evaluations = evaluateAlertConditions(snapshot);

  const pendingDispatches = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT pg_advisory_xact_lock(hashtextextended('intercept:ops_alerts', 0))`,
    );

    const existingRows = await tx.select().from(opsAlertStates);
    const byKey = new Map<string, OpsAlertStateRecord>(
      existingRows.map((row) => [
        row.alertKey,
        {
          alertKey: row.alertKey,
          active: row.active,
          severity: row.severity as AlertSeverity,
          lastFiredAt: row.lastFiredAt,
          lastRecoveredAt: row.lastRecoveredAt,
          fireCount: row.fireCount,
        },
      ]),
    );

    const fired: string[] = [];
    const recovered: string[] = [];
    const suppressed: string[] = [];
    const dispatches: Array<{
      readonly condition: (typeof evaluations)[number];
      readonly transition: "fire" | "recover";
      readonly nextFireCount: number;
    }> = [];

    for (const condition of evaluations) {
      const prev = byKey.get(condition.alertKey) ?? null;
      const transition = decideAlertTransition(prev, condition, now);

      if (transition === "suppress") {
        suppressed.push(condition.alertKey);
        continue;
      }
      if (transition === "noop") {
        continue;
      }

      if (transition === "fire") {
        const nextFireCount = (prev?.fireCount ?? 0) + 1;
        await tx
          .insert(opsAlertStates)
          .values({
            alertKey: condition.alertKey,
            active: true,
            severity: condition.severity,
            lastFiredAt: now,
            lastRecoveredAt: prev?.lastRecoveredAt ?? null,
            lastSummary: condition.summary,
            lastDetails: condition.details,
            fireCount: nextFireCount,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: opsAlertStates.alertKey,
            set: {
              active: true,
              severity: condition.severity,
              lastFiredAt: now,
              lastSummary: condition.summary,
              lastDetails: condition.details,
              fireCount: nextFireCount,
              updatedAt: now,
            },
          });
        fired.push(condition.alertKey);
        dispatches.push({ condition, transition: "fire", nextFireCount });
      } else {
        await tx
          .insert(opsAlertStates)
          .values({
            alertKey: condition.alertKey,
            active: false,
            severity: "recovery",
            lastFiredAt: prev?.lastFiredAt ?? null,
            lastRecoveredAt: now,
            lastSummary: condition.recoverySummary,
            lastDetails: condition.details,
            fireCount: prev?.fireCount ?? 0,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: opsAlertStates.alertKey,
            set: {
              active: false,
              severity: "recovery",
              lastRecoveredAt: now,
              lastSummary: condition.recoverySummary,
              lastDetails: condition.details,
              updatedAt: now,
            },
          });
        recovered.push(condition.alertKey);
        dispatches.push({
          condition,
          transition: "recover",
          nextFireCount: prev?.fireCount ?? 0,
        });
      }
    }

    return { fired, recovered, suppressed, dispatches };
  });

  if (webhookPort) {
    for (const item of pendingDispatches.dispatches) {
      const payload = buildAlertPayload(item.condition, item.transition, now);
      const outcome = await webhookPort.send(payload);
      logger?.info("Ops alert webhook dispatched", {
        alertKey: payload.alertKey,
        severity: payload.severity,
        delivered: outcome.delivered,
        httpStatus: outcome.httpStatus ?? null,
      });
    }
  }

  return {
    fired: pendingDispatches.fired,
    recovered: pendingDispatches.recovered,
    suppressed: pendingDispatches.suppressed,
  };
}
