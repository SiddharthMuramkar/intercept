CREATE TABLE "learner_episodes" (
	"episode_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"tutor_session_id" uuid NOT NULL,
	"concept_id" text,
	"exam_domain" smallint,
	"misconception_code" text,
	"episode_kind" text NOT NULL,
	"summary" text NOT NULL,
	"evidence_excerpt" text,
	"content_hash" text NOT NULL,
	"embedding" halfvec(1024),
	"embedding_model" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_episodes_session_hash_unique" UNIQUE("tutor_session_id","content_hash"),
	CONSTRAINT "learner_episodes_kind_check" CHECK ("learner_episodes"."episode_kind" IN ('struggle', 'breakthrough', 'misconception_hint', 'question', 'synthesis')),
	CONSTRAINT "learner_episodes_exam_domain_check" CHECK ("learner_episodes"."exam_domain" IS NULL OR "learner_episodes"."exam_domain" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "tutor_session_summaries" (
	"tutor_session_id" uuid PRIMARY KEY NOT NULL,
	"learner_id" uuid NOT NULL,
	"scope_type" text NOT NULL,
	"lesson_id" text,
	"exam_domain" smallint,
	"summary_text" text NOT NULL,
	"strengths" text[] DEFAULT '{}'::text[] NOT NULL,
	"weak_spots" text[] DEFAULT '{}'::text[] NOT NULL,
	"inferred_misconceptions" text[] DEFAULT '{}'::text[] NOT NULL,
	"recommended_next" text,
	"extraction_model" text NOT NULL,
	"compacted_retry" boolean DEFAULT false NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutor_session_summaries_scope_type_check" CHECK ("tutor_session_summaries"."scope_type" IN ('lesson', 'test_debrief', 'drill_debrief', 'mock_debrief')),
	CONSTRAINT "tutor_session_summaries_exam_domain_check" CHECK ("tutor_session_summaries"."exam_domain" IS NULL OR "tutor_session_summaries"."exam_domain" BETWEEN 1 AND 5)
);
--> statement-breakpoint
ALTER TABLE "learner_misconception_events" DROP CONSTRAINT "learner_misconception_events_type_check";--> statement-breakpoint
ALTER TABLE "learner_episodes" ADD CONSTRAINT "learner_episodes_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_episodes" ADD CONSTRAINT "learner_episodes_tutor_session_id_tutor_sessions_tutor_session_id_fk" FOREIGN KEY ("tutor_session_id") REFERENCES "public"."tutor_sessions"("tutor_session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_episodes" ADD CONSTRAINT "learner_episodes_concept_id_concepts_concept_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("concept_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_episodes" ADD CONSTRAINT "learner_episodes_misconception_code_misconceptions_code_fk" FOREIGN KEY ("misconception_code") REFERENCES "public"."misconceptions"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_session_summaries" ADD CONSTRAINT "tutor_session_summaries_tutor_session_id_tutor_sessions_tutor_session_id_fk" FOREIGN KEY ("tutor_session_id") REFERENCES "public"."tutor_sessions"("tutor_session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_session_summaries" ADD CONSTRAINT "tutor_session_summaries_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "learner_episodes_learner_created_idx" ON "learner_episodes" USING btree ("learner_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "learner_episodes_learner_concept_idx" ON "learner_episodes" USING btree ("learner_id","concept_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "learner_episodes_learner_session_idx" ON "learner_episodes" USING btree ("learner_id","tutor_session_id");--> statement-breakpoint
CREATE INDEX "learner_episodes_emb_hnsw" ON "learner_episodes" USING hnsw ("embedding" halfvec_cosine_ops) WITH (m=16,ef_construction=64) WHERE "learner_episodes"."embedding" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "tutor_session_summaries_learner_ended_idx" ON "tutor_session_summaries" USING btree ("learner_id","ended_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tutor_sessions_idle_sweep_idx" ON "tutor_sessions" USING btree ("last_activity_at") WHERE "tutor_sessions"."status" = 'active' AND "tutor_sessions"."extraction_status" = 'pending';--> statement-breakpoint
ALTER TABLE "learner_misconception_events" ADD CONSTRAINT "learner_misconception_events_type_check" CHECK ("learner_misconception_events"."event_type" IN ('observed', 'reactivated', 'regressed', 'streak_progress', 'streak_reset', 'remediated', 'inferred_observed', 'dismissed', 'reset'));