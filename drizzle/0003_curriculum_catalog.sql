CREATE TABLE "assessment_items" (
	"item_id" text PRIMARY KEY NOT NULL,
	"content_version" integer DEFAULT 1 NOT NULL,
	"supersedes_id" text,
	"pool" text NOT NULL,
	"lesson_id" text,
	"exam_domain" smallint NOT NULL,
	"task_statement_id" text NOT NULL,
	"exam_scenario" text NOT NULL,
	"mock_scenario_type" text,
	"mock_block" text,
	"primary_concept_id" text NOT NULL,
	"secondary_concept_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"status" text NOT NULL,
	"content_hash" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assessment_items_pool_check" CHECK ("assessment_items"."pool" IN ('test', 'drill', 'mock')),
	CONSTRAINT "assessment_items_exam_domain_check" CHECK ("assessment_items"."exam_domain" BETWEEN 1 AND 5),
	CONSTRAINT "assessment_items_mock_type_check" CHECK ("assessment_items"."mock_scenario_type" IS NULL OR "assessment_items"."mock_scenario_type" IN ('A', 'B')),
	CONSTRAINT "assessment_items_mock_block_check" CHECK ("assessment_items"."mock_block" IS NULL OR "assessment_items"."mock_block" IN ('half-1', 'half-2')),
	CONSTRAINT "assessment_items_status_check" CHECK ("assessment_items"."status" IN ('draft', 'verified', 'retired'))
);
--> statement-breakpoint
CREATE TABLE "concepts" (
	"concept_id" text PRIMARY KEY NOT NULL,
	"exam_domain" smallint NOT NULL,
	"task_statement_ids" text[] NOT NULL,
	"title" text NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"status" text NOT NULL,
	"replaced_by_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "concepts_exam_domain_check" CHECK ("concepts"."exam_domain" BETWEEN 1 AND 5),
	CONSTRAINT "concepts_status_check" CHECK ("concepts"."status" IN ('draft', 'verified', 'retired'))
);
--> statement-breakpoint
CREATE TABLE "misconceptions" (
	"code" text PRIMARY KEY NOT NULL,
	"exam_domain" smallint NOT NULL,
	"concept_id" text NOT NULL,
	"distractor_archetype" text NOT NULL,
	"title" text NOT NULL,
	"remediation_hint" text NOT NULL,
	"allow_single_item_fallback" boolean DEFAULT false NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"status" text NOT NULL,
	"replaced_by_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "misconceptions_exam_domain_check" CHECK ("misconceptions"."exam_domain" BETWEEN 1 AND 5),
	CONSTRAINT "misconceptions_status_check" CHECK ("misconceptions"."status" IN ('draft', 'verified', 'retired'))
);
--> statement-breakpoint
ALTER TABLE "assessment_items" ADD CONSTRAINT "assessment_items_supersedes_id_assessment_items_item_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "public"."assessment_items"("item_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_items" ADD CONSTRAINT "assessment_items_lesson_id_lessons_lesson_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."lessons"("lesson_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assessment_items" ADD CONSTRAINT "assessment_items_primary_concept_id_concepts_concept_id_fk" FOREIGN KEY ("primary_concept_id") REFERENCES "public"."concepts"("concept_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "misconceptions" ADD CONSTRAINT "misconceptions_concept_id_concepts_concept_id_fk" FOREIGN KEY ("concept_id") REFERENCES "public"."concepts"("concept_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "items_pool_status_idx" ON "assessment_items" USING btree ("pool","status","exam_scenario","mock_block");--> statement-breakpoint
CREATE INDEX "items_lesson_idx" ON "assessment_items" USING btree ("lesson_id") WHERE "assessment_items"."pool" = 'test';--> statement-breakpoint
CREATE INDEX "items_primary_concept_idx" ON "assessment_items" USING btree ("primary_concept_id");--> statement-breakpoint
CREATE INDEX "concepts_domain_status_idx" ON "concepts" USING btree ("exam_domain","status");