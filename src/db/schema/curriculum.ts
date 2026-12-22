import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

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

export const concepts = pgTable(
  "concepts",
  {
    conceptId: text("concept_id").primaryKey(),
    examDomain: smallint("exam_domain").notNull(),
    taskStatementIds: text("task_statement_ids").array().notNull(),
    title: text("title").notNull(),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    status: text("status").notNull(),
    replacedByIds: text("replaced_by_ids").array().notNull().default(sql`'{}'::text[]`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("concepts_domain_status_idx").on(table.examDomain, table.status),
    check("concepts_exam_domain_check", sql`${table.examDomain} BETWEEN 1 AND 5`),
    check("concepts_status_check", sql`${table.status} IN ('draft', 'verified', 'retired')`),
  ],
);

export const misconceptions = pgTable(
  "misconceptions",
  {
    code: text("code").primaryKey(),
    examDomain: smallint("exam_domain").notNull(),
    conceptId: text("concept_id")
      .notNull()
      .references(() => concepts.conceptId),
    distractorArchetype: text("distractor_archetype").notNull(),
    title: text("title").notNull(),
    remediationHint: text("remediation_hint").notNull(),
    allowSingleItemFallback: boolean("allow_single_item_fallback").notNull().default(false),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    status: text("status").notNull(),
    replacedByIds: text("replaced_by_ids").array().notNull().default(sql`'{}'::text[]`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("misconceptions_exam_domain_check", sql`${table.examDomain} BETWEEN 1 AND 5`),
    check("misconceptions_status_check", sql`${table.status} IN ('draft', 'verified', 'retired')`),
  ],
);

export const assessmentItems = pgTable(
  "assessment_items",
  {
    itemId: text("item_id").primaryKey(),
    contentVersion: integer("content_version").notNull().default(1),
    supersedesId: text("supersedes_id").references((): AnyPgColumn => assessmentItems.itemId),
    pool: text("pool").notNull(),
    lessonId: text("lesson_id").references(() => lessons.lessonId),
    examDomain: smallint("exam_domain").notNull(),
    taskStatementId: text("task_statement_id").notNull(),
    examScenario: text("exam_scenario").notNull(),
    mockScenarioType: text("mock_scenario_type"),
    mockBlock: text("mock_block"),
    primaryConceptId: text("primary_concept_id")
      .notNull()
      .references(() => concepts.conceptId),
    secondaryConceptIds: text("secondary_concept_ids").array().notNull().default(sql`'{}'::text[]`),
    blueprintVersion: text("blueprint_version").notNull().default("1.2"),
    status: text("status").notNull(),
    contentHash: text("content_hash").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("items_pool_status_idx").on(
      table.pool,
      table.status,
      table.examScenario,
      table.mockBlock,
    ),
    index("items_lesson_idx").on(table.lessonId).where(sql`${table.pool} = 'test'`),
    index("items_primary_concept_idx").on(table.primaryConceptId),
    check("assessment_items_pool_check", sql`${table.pool} IN ('test', 'drill', 'mock')`),
    check("assessment_items_exam_domain_check", sql`${table.examDomain} BETWEEN 1 AND 5`),
    check(
      "assessment_items_mock_type_check",
      sql`${table.mockScenarioType} IS NULL OR ${table.mockScenarioType} IN ('A', 'B')`,
    ),
    check(
      "assessment_items_mock_block_check",
      sql`${table.mockBlock} IS NULL OR ${table.mockBlock} IN ('half-1', 'half-2')`,
    ),
    check(
      "assessment_items_status_check",
      sql`${table.status} IN ('draft', 'verified', 'retired')`,
    ),
  ],
);
