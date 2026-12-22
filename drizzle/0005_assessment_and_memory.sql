CREATE TABLE "concept_review_log" (
	"review_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"concept_id" text NOT NULL,
	"attempt_id" uuid,
	"source_item_id" text NOT NULL,
	"source_pool" text NOT NULL,
	"role" text NOT NULL,
	"rating" smallint NOT NULL,
	"is_correct" boolean NOT NULL,
	"fast_only" boolean DEFAULT false NOT NULL,
	"elapsed_days" double precision DEFAULT 0 NOT NULL,
	"stability_before" double precision NOT NULL,
	"stability_after" double precision NOT NULL,
	"stability_fast_before" double precision NOT NULL,
	"stability_fast_after" double precision NOT NULL,
	"due_after" timestamp with time zone NOT NULL,
	"reviewed_at" timestamp with time zone NOT NULL,
	CONSTRAINT "concept_review_log_role_check" CHECK ("concept_review_log"."role" IN ('primary', 'secondary')),
	CONSTRAINT "concept_review_log_rating_check" CHECK ("concept_review_log"."rating" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE "learner_concept_state" (
	"learner_id" uuid NOT NULL,
	"concept_id" text NOT NULL,
	"fsrs_state" smallint DEFAULT 0 NOT NULL,
	"stability" double precision DEFAULT 0 NOT NULL,
	"stability_fast" double precision DEFAULT 0 NOT NULL,
	"difficulty" double precision DEFAULT 0 NOT NULL,
	"reps" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"scheduled_days" double precision DEFAULT 0 NOT NULL,
	"learning_step" integer DEFAULT 0 NOT NULL,
	"accuracy_ema" double precision DEFAULT 0 NOT NULL,
	"transfer_count" integer DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone NOT NULL,
	"last_review_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_concept_state_learner_id_concept_id_pk" PRIMARY KEY("learner_id","concept_id"),
	CONSTRAINT "learner_concept_state_fsrs_state_check" CHECK ("learner_concept_state"."fsrs_state" BETWEEN 0 AND 3)
);
--> statement-breakpoint
CREATE TABLE "learner_item_exposure" (
	"exposure_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"attempt_id" uuid NOT NULL,
	"pool" text NOT NULL,
	"delivered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"is_correct" boolean,
	"flagged" boolean,
	"display_position" integer NOT NULL,
	CONSTRAINT "learner_item_exposure_attempt_item_unique" UNIQUE("attempt_id","item_id"),
	CONSTRAINT "learner_item_exposure_pool_check" CHECK ("learner_item_exposure"."pool" IN ('test', 'drill', 'mock'))
);
--> statement-breakpoint
CREATE TABLE "learner_misconception_events" (
	"event_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"code" text NOT NULL,
	"event_type" text NOT NULL,
	"from_status" text,
	"to_status" text NOT NULL,
	"evidence_source" text NOT NULL,
	"item_id" text,
	"attempt_id" uuid,
	"occurred_at" timestamp with time zone NOT NULL,
	CONSTRAINT "learner_misconception_events_type_check" CHECK ("learner_misconception_events"."event_type" IN ('observed', 'reactivated', 'regressed', 'streak_progress', 'streak_reset', 'remediated'))
);
--> statement-breakpoint
CREATE TABLE "learner_misconceptions" (
	"learner_id" uuid NOT NULL,
	"code" text NOT NULL,
	"status" text NOT NULL,
	"evidence_source" text NOT NULL,
	"observation_count" integer DEFAULT 0 NOT NULL,
	"streak" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"first_observed_at" timestamp with time zone NOT NULL,
	"last_observed_at" timestamp with time zone NOT NULL,
	"remediated_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_misconceptions_learner_id_code_pk" PRIMARY KEY("learner_id","code"),
	CONSTRAINT "learner_misconceptions_status_check" CHECK ("learner_misconceptions"."status" IN ('active', 'remediated', 'regressed', 'dismissed_by_learner')),
	CONSTRAINT "learner_misconceptions_evidence_check" CHECK ("learner_misconceptions"."evidence_source" IN ('assessment', 'tutor_chat'))
);
--> statement-breakpoint
CREATE TABLE "test_attempt_answers" (
	"attempt_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"selected_display" text NOT NULL,
	"selected_option" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"rating" smallint NOT NULL,
	"fast_only" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "test_attempt_answers_attempt_id_item_id_pk" PRIMARY KEY("attempt_id","item_id"),
	CONSTRAINT "test_attempt_answers_option_check" CHECK ("test_attempt_answers"."selected_option" IN ('A','B','C','D')),
	CONSTRAINT "test_attempt_answers_display_check" CHECK ("test_attempt_answers"."selected_display" IN ('A','B','C','D')),
	CONSTRAINT "test_attempt_answers_rating_check" CHECK ("test_attempt_answers"."rating" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE "test_attempts" (
	"attempt_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"lesson_id" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"item_ids" text[] NOT NULL,
	"option_orders" jsonb NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"item_count" smallint NOT NULL,
	"correct_count" smallint,
	"memory_summary" jsonb,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"submitted_at" timestamp with time zone,
	CONSTRAINT "test_attempts_status_check" CHECK ("test_attempts"."status" IN ('in_progress', 'submitted'))
);
--> statement-breakpoint
ALTER TABLE "concept_review_log" ADD CONSTRAINT "concept_review_log_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_review_log" ADD CONSTRAINT "concept_review_log_concept_id_concepts_concept_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("concept_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "concept_review_log" ADD CONSTRAINT "concept_review_log_source_item_id_assessment_items_item_id_fk" FOREIGN KEY ("source_item_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_concept_state" ADD CONSTRAINT "learner_concept_state_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_concept_state" ADD CONSTRAINT "learner_concept_state_concept_id_concepts_concept_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("concept_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_item_exposure" ADD CONSTRAINT "learner_item_exposure_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_item_exposure" ADD CONSTRAINT "learner_item_exposure_item_id_assessment_items_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_misconception_events" ADD CONSTRAINT "learner_misconception_events_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_misconception_events" ADD CONSTRAINT "learner_misconception_events_code_misconceptions_code_fk" FOREIGN KEY ("code") REFERENCES "public"."misconceptions"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_misconceptions" ADD CONSTRAINT "learner_misconceptions_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_misconceptions" ADD CONSTRAINT "learner_misconceptions_code_misconceptions_code_fk" FOREIGN KEY ("code") REFERENCES "public"."misconceptions"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempt_answers" ADD CONSTRAINT "test_attempt_answers_attempt_id_test_attempts_attempt_id_fk" FOREIGN KEY ("attempt_id") REFERENCES "public"."test_attempts"("attempt_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempt_answers" ADD CONSTRAINT "test_attempt_answers_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempt_answers" ADD CONSTRAINT "test_attempt_answers_item_id_assessment_items_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "test_attempts" ADD CONSTRAINT "test_attempts_lesson_id_lessons_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("lesson_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "concept_review_log_learner_concept_idx" ON "concept_review_log" USING btree ("learner_id","concept_id","reviewed_at");--> statement-breakpoint
CREATE INDEX "learner_concept_state_due_idx" ON "learner_concept_state" USING btree ("learner_id","due_at");--> statement-breakpoint
CREATE INDEX "learner_item_exposure_learner_item_idx" ON "learner_item_exposure" USING btree ("learner_id","item_id","answered_at");--> statement-breakpoint
CREATE INDEX "learner_misconception_events_learner_code_idx" ON "learner_misconception_events" USING btree ("learner_id","code","occurred_at");--> statement-breakpoint
CREATE INDEX "test_attempts_learner_lesson_idx" ON "test_attempts" USING btree ("learner_id","lesson_id","started_at");