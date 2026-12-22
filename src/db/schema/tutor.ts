import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { learners } from "./learners";

/**
 * Persistent Tutor Session scoped to a single Lesson or post-submission Test/Mock debrief
 * (ADR-0004). Stores the frozen session-start Learner Memory snapshot for prefix caching
 * and rollover metadata for auto-compaction at 120K prompt tokens or 20 Learner turns.
 */
export const tutorSessions = pgTable(
  "tutor_sessions",
  {
    tutorSessionId: uuid("tutor_session_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    scopeType: text("scope_type").notNull(),
    lessonId: text("lesson_id"),
    attemptId: uuid("attempt_id"),
    drillId: uuid("drill_id"),
    drillItemId: text("drill_item_id"),
    mockSessionId: uuid("mock_session_id"),
    status: text("status").notNull().default("active"),
    supersededBySessionId: uuid("superseded_by_session_id").references(
      (): AnyPgColumn => tutorSessions.tutorSessionId,
    ),
    rolloverSummary: text("rollover_summary"),
    frozenMemorySnapshot: text("frozen_memory_snapshot").notNull(),
    learnerTurnCount: integer("learner_turn_count").notNull().default(0),
    lastPromptTokens: integer("last_prompt_tokens").notNull().default(0),
    reasoningPrunedAt: timestamp("reasoning_pruned_at", { withTimezone: true }),
    extractionStatus: text("extraction_status").notNull().default("pending"),
    extractionSkipReason: text("extraction_skip_reason"),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("tutor_sessions_learner_active_idx").on(
      table.learnerId,
      table.status,
      table.lastActivityAt.desc(),
    ),
    index("tutor_sessions_prune_scan_idx")
      .on(table.lastActivityAt)
      .where(sql`${table.reasoningPrunedAt} IS NULL`),
    index("tutor_sessions_idle_sweep_idx")
      .on(table.lastActivityAt)
      .where(sql`${table.status} = 'active' AND ${table.extractionStatus} = 'pending'`),
    check(
      "tutor_sessions_scope_type_check",
      sql`${table.scopeType} IN ('lesson', 'test_debrief', 'drill_debrief', 'mock_debrief')`,
    ),
    check(
      "tutor_sessions_status_check",
      sql`${table.status} IN ('active', 'closed', 'rolled_over')`,
    ),
    check(
      "tutor_sessions_extraction_status_check",
      sql`${table.extractionStatus} IN ('pending', 'queued', 'completed', 'skipped', 'failed')`,
    ),
    check("tutor_sessions_turn_count_nonneg", sql`${table.learnerTurnCount} >= 0`),
    check("tutor_sessions_prompt_tokens_nonneg", sql`${table.lastPromptTokens} >= 0`),
  ],
);

/**
 * Verbatim multi-turn Tutor transcript. `reasoning_content` is strictly server-only
 * (Preserved Thinking replay) and nulled out on session close, rollover/compaction,
 * or 24h inactivity (ADR-0004).
 */
export const tutorMessages = pgTable(
  "tutor_messages",
  {
    tutorMessageId: uuid("tutor_message_id").primaryKey().defaultRandom(),
    tutorSessionId: uuid("tutor_session_id")
      .notNull()
      .references(() => tutorSessions.tutorSessionId),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    seq: integer("seq").notNull(),
    role: text("role").notNull(),
    content: text("content"),
    reasoningContent: text("reasoning_content"),
    toolCalls: jsonb("tool_calls"),
    toolCallId: text("tool_call_id"),
    widgetSnapshot: jsonb("widget_snapshot"),
    escalatedFromSimplerView: boolean("escalated_from_simpler_view").notNull().default(false),
    ragChunks: jsonb("rag_chunks"),
    citations: jsonb("citations").notNull().default(sql`'[]'::jsonb`),
    finishReason: text("finish_reason"),
    promptTokens: integer("prompt_tokens"),
    cachedTokens: integer("cached_tokens"),
    completionTokens: integer("completion_tokens"),
    reasoningTokens: integer("reasoning_tokens"),
    estimatedCostMicroUsd: bigint("estimated_cost_microusd", { mode: "bigint" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("tutor_messages_session_seq_unique").on(table.tutorSessionId, table.seq),
    index("tutor_messages_session_seq_idx").on(table.tutorSessionId, table.seq),
    check("tutor_messages_role_check", sql`${table.role} IN ('user', 'assistant', 'tool')`),
    check("tutor_messages_seq_positive", sql`${table.seq} >= 1`),
  ],
);
