CREATE TABLE "scenario_drill_answers" (
	"drill_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"selected_display" text NOT NULL,
	"selected_option" text NOT NULL,
	"is_correct" boolean NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"rating" smallint NOT NULL,
	"is_novel_transfer" boolean DEFAULT false NOT NULL,
	"fast_only" boolean DEFAULT false NOT NULL,
	"memory_summary" jsonb NOT NULL,
	"answered_at" timestamp with time zone NOT NULL,
	CONSTRAINT "scenario_drill_answers_drill_id_item_id_pk" PRIMARY KEY("drill_id","item_id"),
	CONSTRAINT "scenario_drill_answers_option_check" CHECK ("scenario_drill_answers"."selected_option" IN ('A','B','C','D')),
	CONSTRAINT "scenario_drill_answers_display_check" CHECK ("scenario_drill_answers"."selected_display" IN ('A','B','C','D')),
	CONSTRAINT "scenario_drill_answers_rating_check" CHECK ("scenario_drill_answers"."rating" BETWEEN 1 AND 4)
);
--> statement-breakpoint
CREATE TABLE "scenario_drills" (
	"drill_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"target_count" smallint NOT NULL,
	"item_count" smallint NOT NULL,
	"filter_scenario" text,
	"filter_domain" smallint,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"item_ids" text[] NOT NULL,
	"option_orders" jsonb NOT NULL,
	"pace_timer_seconds" integer,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"answered_count" smallint DEFAULT 0 NOT NULL,
	"correct_count" smallint DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "scenario_drills_mode_check" CHECK ("scenario_drills"."mode" IN ('quick_5', 'full_15')),
	CONSTRAINT "scenario_drills_target_count_check" CHECK ("scenario_drills"."target_count" IN (5, 15)),
	CONSTRAINT "scenario_drills_item_count_check" CHECK ("scenario_drills"."item_count" BETWEEN 1 AND 15),
	CONSTRAINT "scenario_drills_filter_scenario_check" CHECK ("scenario_drills"."filter_scenario" IS NULL OR "scenario_drills"."filter_scenario" IN ('S1','S2','S3','S4','S5','S6')),
	CONSTRAINT "scenario_drills_filter_domain_check" CHECK ("scenario_drills"."filter_domain" IS NULL OR "scenario_drills"."filter_domain" BETWEEN 1 AND 5),
	CONSTRAINT "scenario_drills_status_check" CHECK ("scenario_drills"."status" IN ('in_progress', 'completed')),
	CONSTRAINT "scenario_drills_pace_timer_check" CHECK ("scenario_drills"."pace_timer_seconds" IS NULL OR "scenario_drills"."pace_timer_seconds" > 0)
);
--> statement-breakpoint
ALTER TABLE "tutor_sessions" DROP CONSTRAINT "tutor_sessions_scope_type_check";--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD COLUMN "drill_id" uuid;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD COLUMN "drill_item_id" text;--> statement-breakpoint
ALTER TABLE "scenario_drill_answers" ADD CONSTRAINT "scenario_drill_answers_drill_id_scenario_drills_drill_id_fk" FOREIGN KEY ("drill_id") REFERENCES "public"."scenario_drills"("drill_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_drill_answers" ADD CONSTRAINT "scenario_drill_answers_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_drill_answers" ADD CONSTRAINT "scenario_drill_answers_item_id_assessment_items_item_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "scenario_drills" ADD CONSTRAINT "scenario_drills_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "scenario_drill_answers_learner_drill_idx" ON "scenario_drill_answers" USING btree ("learner_id","drill_id");--> statement-breakpoint
CREATE INDEX "scenario_drills_learner_started_idx" ON "scenario_drills" USING btree ("learner_id","started_at" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_scope_type_check" CHECK ("tutor_sessions"."scope_type" IN ('lesson', 'test_debrief', 'drill_debrief', 'mock_debrief'));