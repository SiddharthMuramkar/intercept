import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  halfvec,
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
import { assessmentItems, concepts, misconceptions } from "./curriculum";
import { learners } from "./learners";
import { tutorSessions } from "./tutor";

/** Layer 1: per-Concept FSRS-7 state (synchronous, deterministic, zero LLM calls). */
export const learnerConceptState = pgTable(
  "learner_concept_state",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    conceptId: text("concept_id")
      .notNull()
      .references(() => concepts.conceptId),
    fsrsState: smallint("fsrs_state").notNull().default(0),
    stability: doublePrecision("stability").notNull().default(0),
    stabilityFast: doublePrecision("stability_fast").notNull().default(0),
    difficulty: doublePrecision("difficulty").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    scheduledDays: doublePrecision("scheduled_days").notNull().default(0),
    learningStep: integer("learning_step").notNull().default(0),
    accuracyEma: doublePrecision("accuracy_ema").notNull().default(0),
    transferCount: integer("transfer_count").notNull().default(0),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    lastReviewAt: timestamp("last_review_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.learnerId, table.conceptId] }),
    index("learner_concept_state_due_idx").on(table.learnerId, table.dueAt),
    check("learner_concept_state_fsrs_state_check", sql`${table.fsrsState} BETWEEN 0 AND 3`),
  ],
);

/** Layer 1: immutable review ledger (append-only for the application role). */
export const conceptReviewLog = pgTable(
  "concept_review_log",
  {
    reviewId: uuid("review_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    conceptId: text("concept_id")
      .notNull()
      .references(() => concepts.conceptId),
    attemptId: uuid("attempt_id"),
    sourceItemId: text("source_item_id")
      .notNull()
      .references(() => assessmentItems.itemId),
    sourcePool: text("source_pool").notNull(),
    role: text("role").notNull(),
    rating: smallint("rating").notNull(),
    isCorrect: boolean("is_correct").notNull(),
    fastOnly: boolean("fast_only").notNull().default(false),
    elapsedDays: doublePrecision("elapsed_days").notNull().default(0),
    stabilityBefore: doublePrecision("stability_before").notNull(),
    stabilityAfter: doublePrecision("stability_after").notNull(),
    stabilityFastBefore: doublePrecision("stability_fast_before").notNull(),
    stabilityFastAfter: doublePrecision("stability_fast_after").notNull(),
    dueAfter: timestamp("due_after", { withTimezone: true }).notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("concept_review_log_learner_concept_idx").on(
      table.learnerId,
      table.conceptId,
      table.reviewedAt,
    ),
    check("concept_review_log_role_check", sql`${table.role} IN ('primary', 'secondary')`),
    check("concept_review_log_rating_check", sql`${table.rating} BETWEEN 1 AND 4`),
  ],
);

/** Layer 2: per-Learner Misconception status (assessment-verified or inferred). */
export const learnerMisconceptions = pgTable(
  "learner_misconceptions",
  {
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    code: text("code")
      .notNull()
      .references(() => misconceptions.code),
    status: text("status").notNull(),
    evidenceSource: text("evidence_source").notNull(),
    observationCount: integer("observation_count").notNull().default(0),
    streak: jsonb("streak").notNull().default(sql`'[]'::jsonb`),
    firstObservedAt: timestamp("first_observed_at", { withTimezone: true }).notNull(),
    lastObservedAt: timestamp("last_observed_at", { withTimezone: true }).notNull(),
    remediatedAt: timestamp("remediated_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.learnerId, table.code] }),
    check(
      "learner_misconceptions_status_check",
      sql`${table.status} IN ('active', 'remediated', 'regressed', 'dismissed_by_learner')`,
    ),
    check(
      "learner_misconceptions_evidence_check",
      sql`${table.evidenceSource} IN ('assessment', 'tutor_chat')`,
    ),
  ],
);

/** Layer 2: append-only Misconception audit history. */
export const learnerMisconceptionEvents = pgTable(
  "learner_misconception_events",
  {
    eventId: uuid("event_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    code: text("code")
      .notNull()
      .references(() => misconceptions.code),
    eventType: text("event_type").notNull(),
    fromStatus: text("from_status"),
    toStatus: text("to_status").notNull(),
    evidenceSource: text("evidence_source").notNull(),
    itemId: text("item_id"),
    attemptId: uuid("attempt_id"),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("learner_misconception_events_learner_code_idx").on(
      table.learnerId,
      table.code,
      table.occurredAt,
    ),
    check(
      "learner_misconception_events_type_check",
      sql`${table.eventType} IN ('observed', 'reactivated', 'regressed', 'streak_progress', 'streak_reset', 'remediated', 'inferred_observed', 'dismissed', 'reset')`,
    ),
  ],
);

/** Layer 3: extracted tutoring episodes indexed by per-Learner B-tree + optional HNSW vector. */
export const learnerEpisodes = pgTable(
  "learner_episodes",
  {
    episodeId: uuid("episode_id").primaryKey().defaultRandom(),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    tutorSessionId: uuid("tutor_session_id")
      .notNull()
      .references(() => tutorSessions.tutorSessionId),
    conceptId: text("concept_id").references(() => concepts.conceptId),
    examDomain: smallint("exam_domain"),
    misconceptionCode: text("misconception_code").references(() => misconceptions.code),
    episodeKind: text("episode_kind").notNull(),
    summary: text("summary").notNull(),
    evidenceExcerpt: text("evidence_excerpt"),
    contentHash: text("content_hash").notNull(),
    /** Nullable so TEI outages still persist & retrieve episodes via recency / concept_id. */
    embedding: halfvec("embedding", { dimensions: 1024 }),
    embeddingModel: text("embedding_model"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("learner_episodes_session_hash_unique").on(table.tutorSessionId, table.contentHash),
    index("learner_episodes_learner_created_idx").on(table.learnerId, table.createdAt.desc()),
    index("learner_episodes_learner_concept_idx").on(
      table.learnerId,
      table.conceptId,
      table.createdAt.desc(),
    ),
    index("learner_episodes_learner_session_idx").on(table.learnerId, table.tutorSessionId),
    index("learner_episodes_emb_hnsw")
      .using("hnsw", table.embedding.op("halfvec_cosine_ops"))
      .with({ m: 16, ef_construction: 64 })
      .where(sql`${table.embedding} IS NOT NULL`),
    check(
      "learner_episodes_kind_check",
      sql`${table.episodeKind} IN ('struggle', 'breakthrough', 'misconception_hint', 'question', 'synthesis')`,
    ),
    check(
      "learner_episodes_exam_domain_check",
      sql`${table.examDomain} IS NULL OR ${table.examDomain} BETWEEN 1 AND 5`,
    ),
  ],
);

/** Layer 4: structured per-Tutor Session summaries extracted asynchronously at boundaries. */
export const tutorSessionSummaries = pgTable(
  "tutor_session_summaries",
  {
    tutorSessionId: uuid("tutor_session_id")
      .primaryKey()
      .references(() => tutorSessions.tutorSessionId),
    learnerId: uuid("learner_id")
      .notNull()
      .references(() => learners.learnerId),
    scopeType: text("scope_type").notNull(),
    lessonId: text("lesson_id"),
    examDomain: smallint("exam_domain"),
    summaryText: text("summary_text").notNull(),
    strengths: text("strengths").array().notNull().default(sql`'{}'::text[]`),
    weakSpots: text("weak_spots").array().notNull().default(sql`'{}'::text[]`),
    inferredMisconceptions: text("inferred_misconceptions")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    recommendedNext: text("recommended_next"),
    extractionModel: text("extraction_model").notNull(),
    compactedRetry: boolean("compacted_retry").notNull().default(false),
    endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("tutor_session_summaries_learner_ended_idx").on(table.learnerId, table.endedAt.desc()),
    check(
      "tutor_session_summaries_scope_type_check",
      sql`${table.scopeType} IN ('lesson', 'test_debrief', 'drill_debrief', 'mock_debrief')`,
    ),
    check(
      "tutor_session_summaries_exam_domain_check",
      sql`${table.examDomain} IS NULL OR ${table.examDomain} BETWEEN 1 AND 5`,
    ),
  ],
);
