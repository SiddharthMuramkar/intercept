import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { assessmentItems } from "./curriculum";
import { learners } from "./learners";

/**
 * One Scenario Drill sitting (5-item Quick Review or 15-item Full Scenario Drill).
 * Items belong exclusively to `pool = 'drill'`; `paceTimerSeconds` is advisory/non-blocking.
 */
export const scenarioDrills = pgTable(
  "scenario_drills",
  {
    drillId: uuid("drill_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    mode: text("mode").notNull(),
    targetCount: smallint("target_count").notNull(),
    itemCount: smallint("item_count").notNull(),
    filterScenario: text("filter_scenario"),
    filterDomain: smallint("filter_domain"),
    status: text("status").notNull().default("in_progress"),
    itemIds: text("item_ids").array().notNull(),
    /** `{ [itemId]: ["C","A","D","B"] }` — display position → authored letter. */
    optionOrders: jsonb("option_orders").notNull(),
    paceTimerSeconds: integer("pace_timer_seconds"),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    answeredCount: smallint("answered_count").notNull().default(0),
    correctCount: smallint("correct_count").notNull().default(0),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("scenario_drills_learner_started_idx").on(table.learnerId, table.startedAt.desc()),
    check("scenario_drills_mode_check", sql`${table.mode} IN ('quick_5', 'full_15')`),
    check("scenario_drills_target_count_check", sql`${table.targetCount} IN (5, 15)`),
    check("scenario_drills_item_count_check", sql`${table.itemCount} BETWEEN 1 AND 15`),
    check(
      "scenario_drills_filter_scenario_check",
      sql`${table.filterScenario} IS NULL OR ${table.filterScenario} IN ('S1','S2','S3','S4','S5','S6')`,
    ),
    check(
      "scenario_drills_filter_domain_check",
      sql`${table.filterDomain} IS NULL OR ${table.filterDomain} BETWEEN 1 AND 5`,
    ),
    check("scenario_drills_status_check", sql`${table.status} IN ('in_progress', 'completed')`),
    check(
      "scenario_drills_pace_timer_check",
      sql`${table.paceTimerSeconds} IS NULL OR ${table.paceTimerSeconds} > 0`,
    ),
  ],
);

/**
 * Per-item graded Scenario Drill answer (append-only for `intercept_app`).
 * Written synchronously alongside FSRS-7 Learner Memory updates when each item is submitted.
 */
export const scenarioDrillAnswers = pgTable(
  "scenario_drill_answers",
  {
    drillId: uuid("drill_id")
      .notNull()
      .references(() => scenarioDrills.drillId),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    itemId: text("item_id")
      .notNull()
      .references(() => assessmentItems.itemId),
    selectedDisplay: text("selected_display").notNull(),
    selectedOption: text("selected_option").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    flagged: boolean("flagged").notNull().default(false),
    rating: smallint("rating").notNull(),
    isNovelTransfer: boolean("is_novel_transfer").notNull().default(false),
    fastOnly: boolean("fast_only").notNull().default(false),
    memorySummary: jsonb("memory_summary").notNull(),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.drillId, table.itemId] }),
    index("scenario_drill_answers_learner_drill_idx").on(table.learnerId, table.drillId),
    check("scenario_drill_answers_option_check", sql`${table.selectedOption} IN ('A','B','C','D')`),
    check(
      "scenario_drill_answers_display_check",
      sql`${table.selectedDisplay} IN ('A','B','C','D')`,
    ),
    check("scenario_drill_answers_rating_check", sql`${table.rating} BETWEEN 1 AND 4`),
  ],
);
