CREATE TABLE "tutor_messages" (
	"tutor_message_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tutor_session_id" uuid NOT NULL,
	"learner_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"role" text NOT NULL,
	"content" text,
	"reasoning_content" text,
	"tool_calls" jsonb,
	"tool_call_id" text,
	"widget_snapshot" jsonb,
	"escalated_from_simpler_view" boolean DEFAULT false NOT NULL,
	"citations" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"finish_reason" text,
	"prompt_tokens" integer,
	"cached_tokens" integer,
	"completion_tokens" integer,
	"reasoning_tokens" integer,
	"estimated_cost_microusd" bigint,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutor_messages_session_seq_unique" UNIQUE("tutor_session_id","seq"),
	CONSTRAINT "tutor_messages_role_check" CHECK ("tutor_messages"."role" IN ('user', 'assistant', 'tool')),
	CONSTRAINT "tutor_messages_seq_positive" CHECK ("tutor_messages"."seq" >= 1)
);
--> statement-breakpoint
CREATE TABLE "tutor_sessions" (
	"tutor_session_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"learner_id" uuid NOT NULL,
	"scope_type" text NOT NULL,
	"lesson_id" text,
	"attempt_id" uuid,
	"mock_session_id" uuid,
	"status" text DEFAULT 'active' NOT NULL,
	"superseded_by_session_id" uuid,
	"rollover_summary" text,
	"frozen_memory_snapshot" text NOT NULL,
	"learner_turn_count" integer DEFAULT 0 NOT NULL,
	"last_prompt_tokens" integer DEFAULT 0 NOT NULL,
	"reasoning_pruned_at" timestamp with time zone,
	"extraction_status" text DEFAULT 'pending' NOT NULL,
	"extraction_skip_reason" text,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tutor_sessions_scope_type_check" CHECK ("tutor_sessions"."scope_type" IN ('lesson', 'test_debrief', 'mock_debrief')),
	CONSTRAINT "tutor_sessions_status_check" CHECK ("tutor_sessions"."status" IN ('active', 'closed', 'rolled_over')),
	CONSTRAINT "tutor_sessions_extraction_status_check" CHECK ("tutor_sessions"."extraction_status" IN ('pending', 'queued', 'completed', 'skipped', 'failed')),
	CONSTRAINT "tutor_sessions_turn_count_nonneg" CHECK ("tutor_sessions"."learner_turn_count" >= 0),
	CONSTRAINT "tutor_sessions_prompt_tokens_nonneg" CHECK ("tutor_sessions"."last_prompt_tokens" >= 0)
);
--> statement-breakpoint
ALTER TABLE "tutor_messages" ADD CONSTRAINT "tutor_messages_tutor_session_id_tutor_sessions_tutor_session_id_fk" FOREIGN KEY ("tutor_session_id") REFERENCES "public"."tutor_sessions"("tutor_session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_messages" ADD CONSTRAINT "tutor_messages_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tutor_sessions" ADD CONSTRAINT "tutor_sessions_superseded_by_session_id_tutor_sessions_tutor_session_id_fk" FOREIGN KEY ("superseded_by_session_id") REFERENCES "public"."tutor_sessions"("tutor_session_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tutor_messages_session_seq_idx" ON "tutor_messages" USING btree ("tutor_session_id","seq");--> statement-breakpoint
CREATE INDEX "tutor_sessions_learner_active_idx" ON "tutor_sessions" USING btree ("learner_id","status","last_activity_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "tutor_sessions_prune_scan_idx" ON "tutor_sessions" USING btree ("last_activity_at") WHERE "tutor_sessions"."reasoning_pruned_at" IS NULL;