import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { learners } from "./learners";

/**
 * Per-Learner active Tutor SSE stream lease (1 concurrent stream per Learner).
 * Enforced with `15s` heartbeats and `210s` stale TTL so crashed connections reclaim cleanly.
 * Protected by FORCE ROW LEVEL SECURITY (`learner_isolation`).
 */
export const learnerActiveStreams = pgTable("learner_active_streams", {
  learnerId: uuid("learner_id")
    .primaryKey()
    .references(() => learners.learnerId),
  streamId: uuid("stream_id").notNull(),
  tutorSessionId: uuid("tutor_session_id"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  heartbeatAt: timestamp("heartbeat_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/**
 * Per-Learner UTC daily count-based quotas (ADR-0010):
 * - 120 Tutor turns / UTC day
 * - 40 Parallel live search/extract calls / UTC day
 * - 20 background memory extractions / UTC day
 * Protected by FORCE ROW LEVEL SECURITY (`learner_isolation`).
 */
export const learnerDailyUsage = pgTable(
  "learner_daily_usage",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    utcDate: date("utc_date").notNull(),
    tutorTurns: integer("tutor_turns").notNull().default(0),
    parallelCalls: integer("parallel_calls").notNull().default(0),
    extractionsCount: integer("extractions_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.learnerId, table.utcDate] }),
    check("ldu_tutor_turns_nonneg_check", sql`${table.tutorTurns} >= 0`),
    check("ldu_parallel_calls_nonneg_check", sql`${table.parallelCalls} >= 0`),
    check("ldu_extractions_nonneg_check", sql`${table.extractionsCount} >= 0`),
  ],
);

/**
 * Sliding 5-minute burst window & idempotent refund audit ledger for Tutor turns.
 * Protected by FORCE ROW LEVEL SECURITY (`learner_isolation`).
 */
export const learnerTurnEvents = pgTable(
  "learner_turn_events",
  {
    id: bigserial("id", { mode: "bigint" }).primaryKey(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    utcDate: date("utc_date").notNull(),
    requestId: uuid("request_id").notNull(),
    tutorSessionId: uuid("tutor_session_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    refunded: boolean("refunded").notNull().default(false),
    refundedAt: timestamp("refunded_at", { withTimezone: true }),
    refundReason: text("refund_reason"),
    bypassCaps: boolean("bypass_caps").notNull().default(false),
  },
  (table) => [
    index("lte_learner_created_idx").on(table.learnerId, table.createdAt),
    unique("lte_learner_request_unique").on(table.learnerId, table.requestId),
  ],
);

/**
 * Global estimated daily UTC USD AI spend counter (zero PII; non-learner operational table).
 */
export const globalDailyAiSpend = pgTable(
  "global_daily_ai_spend",
  {
    utcDate: date("utc_date").primaryKey(),
    lithosaiMicroUsd: bigint("lithosai_microusd", { mode: "bigint" }).notNull().default(sql`0`),
    parallelMicroUsd: bigint("parallel_microusd", { mode: "bigint" }).notNull().default(sql`0`),
    totalMicroUsd: bigint("total_microusd", { mode: "bigint" }).notNull().default(sql`0`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("gdas_lithosai_nonneg_check", sql`${table.lithosaiMicroUsd} >= 0`),
    check("gdas_parallel_nonneg_check", sql`${table.parallelMicroUsd} >= 0`),
    check("gdas_total_nonneg_check", sql`${table.totalMicroUsd} >= 0`),
  ],
);

/**
 * Global persistent circuit breaker & billing latch states (ADR-0010).
 * Non-learner operational table; `PUBLIC` revoked, explicit least-privilege grants to `intercept_app`.
 */
export const systemCircuitBreakers = pgTable(
  "system_circuit_breakers",
  {
    breakerKey: text("breaker_key").primaryKey(),
    state: text("state").notNull().default("closed"),
    openedAt: timestamp("opened_at", { withTimezone: true }),
    cooldownUntil: timestamp("cooldown_until", { withTimezone: true }),
    failureCount: integer("failure_count").notNull().default(0),
    meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "scb_breaker_key_check",
      sql`${table.breakerKey} IN ('global_ai_daily', 'lithosai_billing_402', 'tutor_manual_pause', 'parallel_upstream', 'tei_local')`,
    ),
    check("scb_state_check", sql`${table.state} IN ('closed', 'soft_shed', 'open', 'half_open')`),
    check("scb_failure_count_nonneg_check", sql`${table.failureCount} >= 0`),
  ],
);
