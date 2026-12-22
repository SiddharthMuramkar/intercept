CREATE TABLE "ai_call_telemetry" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"purpose" text NOT NULL,
	"model" text NOT NULL,
	"turn_index" integer,
	"attempt_number" integer DEFAULT 1 NOT NULL,
	"outcome" text NOT NULL,
	"http_status" integer,
	"error_class" text,
	"prompt_tokens" integer DEFAULT 0 NOT NULL,
	"cached_tokens" integer DEFAULT 0 NOT NULL,
	"completion_tokens" integer DEFAULT 0 NOT NULL,
	"reasoning_tokens" integer DEFAULT 0 NOT NULL,
	"cost_microusd" bigint DEFAULT 0 NOT NULL,
	"ttfb_ms" integer,
	"ttlt_ms" integer,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "act_provider_check" CHECK ("ai_call_telemetry"."provider" IN ('lithosai', 'parallel')),
	CONSTRAINT "act_purpose_check" CHECK ("ai_call_telemetry"."purpose" IN ('tutor_turn', 'tutor_tool_step', 'session_extraction', 'parallel_search', 'parallel_extract', 'billing_probe')),
	CONSTRAINT "act_turn_index_check" CHECK ("ai_call_telemetry"."turn_index" IS NULL OR "ai_call_telemetry"."turn_index" >= 1),
	CONSTRAINT "act_attempt_number_check" CHECK ("ai_call_telemetry"."attempt_number" >= 1),
	CONSTRAINT "act_outcome_check" CHECK ("ai_call_telemetry"."outcome" IN ('ok', 'error', 'aborted', 'length_truncated')),
	CONSTRAINT "act_prompt_tokens_nonneg_check" CHECK ("ai_call_telemetry"."prompt_tokens" >= 0),
	CONSTRAINT "act_cached_tokens_nonneg_check" CHECK ("ai_call_telemetry"."cached_tokens" >= 0),
	CONSTRAINT "act_completion_tokens_nonneg_check" CHECK ("ai_call_telemetry"."completion_tokens" >= 0),
	CONSTRAINT "act_reasoning_tokens_nonneg_check" CHECK ("ai_call_telemetry"."reasoning_tokens" >= 0),
	CONSTRAINT "act_cost_nonneg_check" CHECK ("ai_call_telemetry"."cost_microusd" >= 0),
	CONSTRAINT "act_ttfb_nonneg_check" CHECK ("ai_call_telemetry"."ttfb_ms" IS NULL OR "ai_call_telemetry"."ttfb_ms" >= 0),
	CONSTRAINT "act_ttlt_nonneg_check" CHECK ("ai_call_telemetry"."ttlt_ms" IS NULL OR "ai_call_telemetry"."ttlt_ms" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ai_telemetry_daily" (
	"utc_date" date NOT NULL,
	"provider" text NOT NULL,
	"purpose" text NOT NULL,
	"model" text NOT NULL,
	"call_count" integer DEFAULT 0 NOT NULL,
	"error_count" integer DEFAULT 0 NOT NULL,
	"prompt_tokens" bigint DEFAULT 0 NOT NULL,
	"cached_tokens" bigint DEFAULT 0 NOT NULL,
	"completion_tokens" bigint DEFAULT 0 NOT NULL,
	"reasoning_tokens" bigint DEFAULT 0 NOT NULL,
	"cost_microusd" bigint DEFAULT 0 NOT NULL,
	"multi_turn_calls" integer DEFAULT 0 NOT NULL,
	"multi_turn_prompt_tokens" bigint DEFAULT 0 NOT NULL,
	"multi_turn_cached_tokens" bigint DEFAULT 0 NOT NULL,
	"multi_turn_cache_hit_pct" double precision,
	"ttfb_p50_ms" integer,
	"ttfb_p95_ms" integer,
	"ttlt_p50_ms" integer,
	"ttlt_p95_ms" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ai_telemetry_daily_utc_date_provider_purpose_model_pk" PRIMARY KEY("utc_date","provider","purpose","model"),
	CONSTRAINT "atd_provider_check" CHECK ("ai_telemetry_daily"."provider" IN ('lithosai', 'parallel')),
	CONSTRAINT "atd_call_count_nonneg_check" CHECK ("ai_telemetry_daily"."call_count" >= 0),
	CONSTRAINT "atd_error_count_nonneg_check" CHECK ("ai_telemetry_daily"."error_count" >= 0),
	CONSTRAINT "atd_cost_nonneg_check" CHECK ("ai_telemetry_daily"."cost_microusd" >= 0),
	CONSTRAINT "atd_multi_turn_calls_nonneg_check" CHECK ("ai_telemetry_daily"."multi_turn_calls" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ops_alert_states" (
	"alert_key" text PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"severity" text DEFAULT 'P2' NOT NULL,
	"last_fired_at" timestamp with time zone,
	"last_recovered_at" timestamp with time zone,
	"last_summary" text,
	"last_details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"fire_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oas_severity_check" CHECK ("ops_alert_states"."severity" IN ('P1', 'P2', 'recovery')),
	CONSTRAINT "oas_fire_count_nonneg_check" CHECK ("ops_alert_states"."fire_count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "ops_service_heartbeats" (
	"service_key" text PRIMARY KEY NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "act_occurred_at_idx" ON "ai_call_telemetry" USING btree ("occurred_at");--> statement-breakpoint
CREATE INDEX "act_provider_occurred_at_idx" ON "ai_call_telemetry" USING btree ("provider","occurred_at");