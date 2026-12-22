CREATE TABLE "mock_exam_items" (
	"mock_session_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"item_id" text NOT NULL,
	"scenario_id" text NOT NULL,
	"mock_block" text NOT NULL,
	"exam_domain" text NOT NULL,
	"option_order" jsonb NOT NULL,
	"delivered_at" timestamp with time zone,
	"selected_display" text,
	"flagged" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp with time zone,
	"is_correct" boolean,
	"rating" smallint,
	"fast_only" boolean DEFAULT false NOT NULL,
	CONSTRAINT "mock_exam_items_mock_session_id_position_pk" PRIMARY KEY("mock_session_id","position"),
	CONSTRAINT "mock_exam_items_session_item_unique" UNIQUE("mock_session_id","item_id"),
	CONSTRAINT "mock_exam_items_position_check" CHECK ("mock_exam_items"."position" BETWEEN 1 AND 60),
	CONSTRAINT "mock_exam_items_scenario_check" CHECK ("mock_exam_items"."scenario_id" IN ('S1', 'S2', 'S3', 'S4', 'S5', 'S6')),
	CONSTRAINT "mock_exam_items_domain_check" CHECK ("mock_exam_items"."exam_domain" IN ('D1', 'D2', 'D3', 'D4', 'D5')),
	CONSTRAINT "mock_exam_items_mock_block_check" CHECK ("mock_exam_items"."mock_block" IN ('typeA-half1', 'typeA-half2', 'typeB-half1', 'typeB-half2')),
	CONSTRAINT "mock_exam_items_selected_display_check" CHECK ("mock_exam_items"."selected_display" IS NULL OR "mock_exam_items"."selected_display" IN ('A', 'B', 'C', 'D')),
	CONSTRAINT "mock_exam_items_rating_check" CHECK ("mock_exam_items"."rating" IS NULL OR "mock_exam_items"."rating" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE "mock_exam_sessions" (
	"mock_session_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"sampled_scenarios" text[] NOT NULL,
	"allocation_summary" jsonb NOT NULL,
	"item_count" smallint DEFAULT 60 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"finalized_at" timestamp with time zone,
	"score_correct" smallint,
	"answered_count" smallint,
	"unanswered_count" smallint,
	"weighted_accuracy" double precision,
	"simulated_readiness_score" smallint,
	"report_summary" jsonb,
	"repeat_confirmed_at" timestamp with time zone,
	CONSTRAINT "mock_exam_sessions_mode_check" CHECK ("mock_exam_sessions"."mode" IN ('strict', 'repeat_practice')),
	CONSTRAINT "mock_exam_sessions_status_check" CHECK ("mock_exam_sessions"."status" IN ('in_progress', 'submitted', 'timed_out', 'abandoned')),
	CONSTRAINT "mock_exam_sessions_repeat_readiness_null_check" CHECK ("mock_exam_sessions"."mode" = 'strict' OR ("mock_exam_sessions"."simulated_readiness_score" IS NULL AND "mock_exam_sessions"."weighted_accuracy" IS NULL)),
	CONSTRAINT "mock_exam_sessions_repeat_confirmed_check" CHECK ("mock_exam_sessions"."mode" = 'strict' OR "mock_exam_sessions"."repeat_confirmed_at" IS NOT NULL),
	CONSTRAINT "mock_exam_sessions_readiness_range_check" CHECK ("mock_exam_sessions"."simulated_readiness_score" IS NULL OR "mock_exam_sessions"."simulated_readiness_score" BETWEEN 100 AND 1000),
	CONSTRAINT "mock_exam_sessions_expires_after_start_check" CHECK ("mock_exam_sessions"."expires_at" > "mock_exam_sessions"."started_at")
);
--> statement-breakpoint
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_mock_session_id_mock_exam_sessions_mock_session_id_fk" FOREIGN KEY ("mock_session_id") REFERENCES "public"."mock_exam_sessions"("mock_session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_exam_items" ADD CONSTRAINT "mock_exam_items_item_id_assessment_items_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mock_exam_sessions" ADD CONSTRAINT "mock_exam_sessions_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mock_exam_items_learner_item_idx" ON "mock_exam_items" USING btree ("learner_id","item_id");--> statement-breakpoint
CREATE INDEX "mock_exam_sessions_learner_started_idx" ON "mock_exam_sessions" USING btree ("learner_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mock_exam_sessions_one_active_per_learner_idx" ON "mock_exam_sessions" USING btree ("learner_id") WHERE "mock_exam_sessions"."status" = 'in_progress';