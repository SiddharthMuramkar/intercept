CREATE TABLE "global_daily_ai_spend" (
	"utc_date" date PRIMARY KEY NOT NULL,
	"lithosai_microusd" bigint DEFAULT 0 NOT NULL,
	"parallel_microusd" bigint DEFAULT 0 NOT NULL,
	"total_microusd" bigint DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gdas_lithosai_nonneg_check" CHECK ("global_daily_ai_spend"."lithosai_microusd" >= 0),
	CONSTRAINT "gdas_parallel_nonneg_check" CHECK ("global_daily_ai_spend"."parallel_microusd" >= 0),
	CONSTRAINT "gdas_total_nonneg_check" CHECK ("global_daily_ai_spend"."total_microusd" >= 0)
);
--> statement-breakpoint
CREATE TABLE "learner_active_streams" (
	"learner_id" uuid PRIMARY KEY NOT NULL,
	"stream_id" uuid NOT NULL,
	"tutor_session_id" uuid,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "learner_daily_usage" (
	"learner_id" uuid NOT NULL,
	"utc_date" date NOT NULL,
	"tutor_turns" integer DEFAULT 0 NOT NULL,
	"parallel_calls" integer DEFAULT 0 NOT NULL,
	"extractions_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_daily_usage_learner_id_utc_date_pk" PRIMARY KEY("learner_id","utc_date"),
	CONSTRAINT "ldu_tutor_turns_nonneg_check" CHECK ("learner_daily_usage"."tutor_turns" >= 0),
	CONSTRAINT "ldu_parallel_calls_nonneg_check" CHECK ("learner_daily_usage"."parallel_calls" >= 0),
	CONSTRAINT "ldu_extractions_nonneg_check" CHECK ("learner_daily_usage"."extractions_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "learner_turn_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"learner_id" uuid NOT NULL,
	"utc_date" date NOT NULL,
	"request_id" uuid NOT NULL,
	"tutor_session_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"refunded" boolean DEFAULT false NOT NULL,
	"refunded_at" timestamp with time zone,
	"refund_reason" text,
	"bypass_caps" boolean DEFAULT false NOT NULL,
	CONSTRAINT "lte_learner_request_unique" UNIQUE("learner_id","request_id")
);
--> statement-breakpoint
CREATE TABLE "system_circuit_breakers" (
	"breaker_key" text PRIMARY KEY NOT NULL,
	"state" text DEFAULT 'closed' NOT NULL,
	"opened_at" timestamp with time zone,
	"cooldown_until" timestamp with time zone,
	"failure_count" integer DEFAULT 0 NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "scb_breaker_key_check" CHECK ("system_circuit_breakers"."breaker_key" IN ('global_ai_daily', 'lithosai_billing_402', 'tutor_manual_pause', 'parallel_upstream', 'tei_local')),
	CONSTRAINT "scb_state_check" CHECK ("system_circuit_breakers"."state" IN ('closed', 'soft_shed', 'open', 'half_open')),
	CONSTRAINT "scb_failure_count_nonneg_check" CHECK ("system_circuit_breakers"."failure_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "learner_active_streams" ADD CONSTRAINT "learner_active_streams_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_daily_usage" ADD CONSTRAINT "learner_daily_usage_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "learner_turn_events" ADD CONSTRAINT "learner_turn_events_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lte_learner_created_idx" ON "learner_turn_events" USING btree ("learner_id","created_at");