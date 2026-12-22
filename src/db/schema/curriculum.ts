import { sql } from "drizzle-orm";
import { check, pgTable, smallint, text, timestamp, unique } from "drizzle-orm/pg-core";

export const topics = pgTable(
  "topics",
  {
    topicId: text("topic_id").primaryKey(),
    sortOrder: smallint("sort_order").notNull().unique(),
    examDomain: smallint("exam_domain"),
    title: text("title").notNull(),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    status: text("status").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "topics_exam_domain_check",
      sql`${table.examDomain} IS NULL OR ${table.examDomain} BETWEEN 1 AND 5`,
    ),
    check("topics_status_check", sql`${table.status} IN ('draft', 'verified', 'retired')`),
  ],
);

export const lessons = pgTable(
  "lessons",
  {
    lessonId: text("lesson_id").primaryKey(),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.topicId),
    sortOrder: smallint("sort_order").notNull(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    examDomain: smallint("exam_domain"),
    taskStatementId: text("task_statement_id"),
    examScenario: text("exam_scenario"),
    widgetEngineId: text("widget_engine_id").notNull(),
    contentHash: text("content_hash").notNull(),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    status: text("status").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("lessons_topic_sort_unique").on(table.topicId, table.sortOrder),
    check(
      "lessons_exam_domain_check",
      sql`${table.examDomain} IS NULL OR ${table.examDomain} BETWEEN 1 AND 5`,
    ),
    check("lessons_status_check", sql`${table.status} IN ('draft', 'verified', 'retired')`),
  ],
);
