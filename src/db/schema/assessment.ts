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
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { assessmentItems, lessons } from "./curriculum";
import { learners } from "./learners";

/** One Test attempt: ordered items plus the per-item option shuffle chosen at start. */
export const testAttempts = pgTable(
  "test_attempts",
  {
    attemptId: uuid("attempt_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => lessons.lessonId),
    status: text("status").notNull().default("in_progress"),
    itemIds: text("item_ids").array().notNull(),
    flaggedItemIds: text("flagged_item_ids").array().notNull().default(sql`'{}'::text[]`),
    /** `{ [itemId]: ["C","A","D","B"] }` — display position → authored letter. */
    optionOrders: jsonb("option_orders").notNull(),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    itemCount: smallint("item_count").notNull(),
    correctCount: smallint("correct_count"),
    memorySummary: jsonb("memory_summary"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
  },
  (table) => [
    index("test_attempts_learner_lesson_idx").on(table.learnerId, table.lessonId, table.startedAt),
    check("test_attempts_status_check", sql`${table.status} IN ('in_progress', 'submitted')`),
  ],
);

export const testAttemptAnswers = pgTable(
  "test_attempt_answers",
  {
    attemptId: uuid("attempt_id")
      .notNull()
      .references(() => testAttempts.attemptId),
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
    fastOnly: boolean("fast_only").notNull().default(false),
    answeredAt: timestamp("answered_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.attemptId, table.itemId] }),
    check("test_attempt_answers_option_check", sql`${table.selectedOption} IN ('A','B','C','D')`),
    check("test_attempt_answers_display_check", sql`${table.selectedDisplay} IN ('A','B','C','D')`),
    check("test_attempt_answers_rating_check", sql`${table.rating} BETWEEN 1 AND 4`),
  ],
);

/** Per-delivery item exposure: written when an item is delivered, completed on grading. */
export const learnerItemExposure = pgTable(
  "learner_item_exposure",
  {
    exposureId: uuid("exposure_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    itemId: text("item_id")
      .notNull()
      .references(() => assessmentItems.itemId),
    /** Id of the delivering context (a Test attempt today; Drills and Mocks reuse the column). */
    attemptId: uuid("attempt_id").notNull(),
    pool: text("pool").notNull(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    isCorrect: boolean("is_correct"),
    flagged: boolean("flagged"),
    displayPosition: integer("display_position").notNull(),
  },
  (table) => [
    unique("learner_item_exposure_attempt_item_unique").on(table.attemptId, table.itemId),
    index("learner_item_exposure_learner_item_idx").on(
      table.learnerId,
      table.itemId,
      table.answeredAt,
    ),
    check("learner_item_exposure_pool_check", sql`${table.pool} IN ('test', 'drill', 'mock')`),
  ],
);
