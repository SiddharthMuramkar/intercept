import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Append-only per-HTTP-call telemetry for LithosAI and Parallel upstream calls (ADR-0010).
 * Strictly zero PII, zero prompts/completions/reasoning_content, zero answer keys.
 * Pruned after 90 days ONLY after nightly 00:15 UTC rollups into `ai_telemetry_daily`.
 */
export const aiCallTelemetry = pgTable(
  "ai_call_telemetry",
  {
    id: bigserial("id", { mode: "bigint" }).primaryKey(),
    provider: text("provider").notNull(),
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    turnIndex: integer("turn_index"),
    attemptNumber: integer("attempt_number").notNull().default(1),
    outcome: text("outcome").notNull(),
    httpStatus: integer("http_status"),
    errorClass: text("error_class"),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    cachedTokens: integer("cached_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    reasoningTokens: integer("reasoning_tokens").notNull().default(0),
    costMicroUsd: bigint("cost_microusd", { mode: "bigint" }).notNull().default(sql`0`),
    ttfbMs: integer("ttfb_ms"),
    ttltMs: integer("ttlt_ms"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("act_occurred_at_idx").on(table.occurredAt),
    index("act_provider_occurred_at_idx").on(table.provider, table.occurredAt),
    check("act_provider_check", sql`${table.provider} IN ('lithosai', 'parallel')`),
    check(
      "act_purpose_check",
      sql`${table.purpose} IN ('tutor_turn', 'tutor_tool_step', 'session_extraction', 'parallel_search', 'parallel_extract', 'billing_probe')`,
    ),
    check("act_turn_index_check", sql`${table.turnIndex} IS NULL OR ${table.turnIndex} >= 1`),
    check("act_attempt_number_check", sql`${table.attemptNumber} >= 1`),
    check(
      "act_outcome_check",
      sql`${table.outcome} IN ('ok', 'error', 'aborted', 'length_truncated')`,
    ),
    check("act_prompt_tokens_nonneg_check", sql`${table.promptTokens} >= 0`),
    check("act_cached_tokens_nonneg_check", sql`${table.cachedTokens} >= 0`),
    check("act_completion_tokens_nonneg_check", sql`${table.completionTokens} >= 0`),
    check("act_reasoning_tokens_nonneg_check", sql`${table.reasoningTokens} >= 0`),
    check("act_cost_nonneg_check", sql`${table.costMicroUsd} >= 0`),
    check("act_ttfb_nonneg_check", sql`${table.ttfbMs} IS NULL OR ${table.ttfbMs} >= 0`),
    check("act_ttlt_nonneg_check", sql`${table.ttltMs} IS NULL OR ${table.ttltMs} >= 0`),
  ],
);

/**
 * Indefinite nightly UTC rollups of AI call telemetry (ADR-0010).
 * Captures multi-turn (`turn_index >= 2`) prefix cache-hit % and p50/p95 latencies.
 * Strictly zero PII; no DELETE grant for runtime role.
 */
export const aiTelemetryDaily = pgTable(
  "ai_telemetry_daily",
  {
    utcDate: date("utc_date").notNull(),
    provider: text("provider").notNull(),
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    callCount: integer("call_count").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    promptTokens: bigint("prompt_tokens", { mode: "bigint" }).notNull().default(sql`0`),
    cachedTokens: bigint("cached_tokens", { mode: "bigint" }).notNull().default(sql`0`),
    completionTokens: bigint("completion_tokens", { mode: "bigint" }).notNull().default(sql`0`),
    reasoningTokens: bigint("reasoning_tokens", { mode: "bigint" }).notNull().default(sql`0`),
    costMicroUsd: bigint("cost_microusd", { mode: "bigint" }).notNull().default(sql`0`),
    multiTurnCalls: integer("multi_turn_calls").notNull().default(0),
    multiTurnPromptTokens: bigint("multi_turn_prompt_tokens", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    multiTurnCachedTokens: bigint("multi_turn_cached_tokens", { mode: "bigint" })
      .notNull()
      .default(sql`0`),
    multiTurnCacheHitPct: doublePrecision("multi_turn_cache_hit_pct"),
    ttfbP50Ms: integer("ttfb_p50_ms"),
    ttfbP95Ms: integer("ttfb_p95_ms"),
    ttltP50Ms: integer("ttlt_p50_ms"),
    ttltP95Ms: integer("ttlt_p95_ms"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.utcDate, table.provider, table.purpose, table.model] }),
    check("atd_provider_check", sql`${table.provider} IN ('lithosai', 'parallel')`),
    check("atd_call_count_nonneg_check", sql`${table.callCount} >= 0`),
    check("atd_error_count_nonneg_check", sql`${table.errorCount} >= 0`),
    check("atd_cost_nonneg_check", sql`${table.costMicroUsd} >= 0`),
    check("atd_multi_turn_calls_nonneg_check", sql`${table.multiTurnCalls} >= 0`),
  ],
);

/**
 * Persistent alert cooldown deduplication (15m per key) and recovery state (ADR-0010).
 * Non-learner operational table; zero PII.
 */
export const opsAlertStates = pgTable(
  "ops_alert_states",
  {
    alertKey: text("alert_key").primaryKey(),
    active: boolean("active").notNull().default(false),
    severity: text("severity").notNull().default("P2"),
    lastFiredAt: timestamp("last_fired_at", { withTimezone: true }),
    lastRecoveredAt: timestamp("last_recovered_at", { withTimezone: true }),
    lastSummary: text("last_summary"),
    lastDetails: jsonb("last_details").notNull().default(sql`'{}'::jsonb`),
    fireCount: integer("fire_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("oas_severity_check", sql`${table.severity} IN ('P1', 'P2', 'recovery')`),
    check("oas_fire_count_nonneg_check", sql`${table.fireCount} >= 0`),
  ],
);

/**
 * Lightweight background service heartbeat table (e.g. pg-boss worker liveness).
 * Non-learner operational table; zero PII.
 */
export const opsServiceHeartbeats = pgTable("ops_service_heartbeats", {
  serviceKey: text("service_key").primaryKey(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
