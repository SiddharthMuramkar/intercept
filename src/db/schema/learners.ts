import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const learners = pgTable(
  "learners",
  {
    learnerId: uuid("learner_id").primaryKey().defaultRandom(),
    workosUserId: text("workos_user_id").notNull().unique(),
    status: text("status").notNull().default("active"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("learners_status_check", sql`${table.status} IN ('active', 'suspended')`)],
);

export const learnerLessonProgress = pgTable(
  "learner_lesson_progress",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    lessonId: text("lesson_id").notNull(),
    topicId: text("topic_id").notNull(),
    status: text("status").notNull().default("not_started"),
    lastVisitedAt: timestamp("last_visited_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.learnerId, table.lessonId] }),
    index("llp_learner_topic_idx").on(table.learnerId, table.topicId),
    check("llp_status_check", sql`${table.status} IN ('not_started', 'in_progress', 'completed')`),
  ],
);
