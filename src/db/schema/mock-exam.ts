import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { assessmentItems } from "./curriculum";
import { learners } from "./learners";

/**
 * One Mock Exam sitting (`strict` or `repeat_practice`).
 * - `expires_at` is fixed server-side at `started_at + 120 min` (non-pausable).
 * - Repeat Practice Mocks strictly enforce NULL `simulated_readiness_score` & `weighted_accuracy`.
 */
export const mockExamSessions = pgTable(
  "mock_exam_sessions",
  {
    mockSessionId: uuid("mock_session_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    mode: text("mode").notNull(),
    status: text("status").notNull().default("in_progress"),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    sampledScenarios: text("sampled_scenarios").array().notNull(),
    allocationSummary: jsonb("allocation_summary").notNull(),
    itemCount: smallint("item_count").notNull().default(60),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    finalizedAt: timestamp("finalized_at", { withTimezone: true }),
    scoreCorrect: smallint("score_correct"),
    answeredCount: smallint("answered_count"),
    unansweredCount: smallint("unanswered_count"),
    weightedAccuracy: doublePrecision("weighted_accuracy"),
    simulatedReadinessScore: smallint("simulated_readiness_score"),
    reportSummary: jsonb("report_summary"),
    repeatConfirmedAt: timestamp("repeat_confirmed_at", { withTimezone: true }),
  },
  (table) => [
    index("mock_exam_sessions_learner_started_idx").on(table.learnerId, table.startedAt),
    uniqueIndex("mock_exam_sessions_one_active_per_learner_idx")
      .on(table.learnerId)
      .where(sql`${table.status} = 'in_progress'`),
    check("mock_exam_sessions_mode_check", sql`${table.mode} IN ('strict', 'repeat_practice')`),
    check(
      "mock_exam_sessions_status_check",
      sql`${table.status} IN ('in_progress', 'submitted', 'timed_out', 'abandoned')`,
    ),
    check(
      "mock_exam_sessions_repeat_readiness_null_check",
      sql`${table.mode} = 'strict' OR (${table.simulatedReadinessScore} IS NULL AND ${table.weightedAccuracy} IS NULL)`,
    ),
    check(
      "mock_exam_sessions_repeat_confirmed_check",
      sql`${table.mode} = 'strict' OR ${table.repeatConfirmedAt} IS NOT NULL`,
    ),
    check(
      "mock_exam_sessions_readiness_range_check",
      sql`${table.simulatedReadinessScore} IS NULL OR ${table.simulatedReadinessScore} BETWEEN 100 AND 1000`,
    ),
    check(
      "mock_exam_sessions_expires_after_start_check",
      sql`${table.expiresAt} > ${table.startedAt}`,
    ),
  ],
);

/**
 * Per-slot Mock Exam item assignments, persisted option shuffle order, on-demand delivery
 * timestamp, autosaved selection, Flag for Review state, and post-finalization grading.
 */
export const mockExamItems = pgTable(
  "mock_exam_items",
  {
    mockSessionId: uuid("mock_session_id")
      .notNull()
      .references(() => mockExamSessions.mockSessionId),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    position: smallint("position").notNull(),
    itemId: text("item_id")
      .notNull()
      .references(() => assessmentItems.itemId),
    scenarioId: text("scenario_id").notNull(),
    mockBlock: text("mock_block").notNull(),
    examDomain: text("exam_domain").notNull(),
    /** Display position → authored letter permutation persisted for Repeat Practice reshuffles. */
    optionOrder: jsonb("option_order").notNull(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    selectedDisplay: text("selected_display"),
    flagged: boolean("flagged").notNull().default(false),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    isCorrect: boolean("is_correct"),
    rating: smallint("rating"),
    fastOnly: boolean("fast_only").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.mockSessionId, table.position] }),
    unique("mock_exam_items_session_item_unique").on(table.mockSessionId, table.itemId),
    index("mock_exam_items_learner_item_idx").on(table.learnerId, table.itemId),
    check("mock_exam_items_position_check", sql`${table.position} BETWEEN 1 AND 60`),
    check(
      "mock_exam_items_scenario_check",
      sql`${table.scenarioId} IN ('S1', 'S2', 'S3', 'S4', 'S5', 'S6')`,
    ),
    check(
      "mock_exam_items_domain_check",
      sql`${table.examDomain} IN ('D1', 'D2', 'D3', 'D4', 'D5')`,
    ),
    check(
      "mock_exam_items_mock_block_check",
      sql`${table.mockBlock} IN ('typeA-half1', 'typeA-half2', 'typeB-half1', 'typeB-half2')`,
    ),
    check(
      "mock_exam_items_selected_display_check",
      sql`${table.selectedDisplay} IS NULL OR ${table.selectedDisplay} IN ('A', 'B', 'C', 'D')`,
    ),
    check(
      "mock_exam_items_rating_check",
      sql`${table.rating} IS NULL OR ${table.rating} BETWEEN 1 AND 4`,
    ),
  ],
);
