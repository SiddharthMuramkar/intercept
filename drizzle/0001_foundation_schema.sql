CREATE TABLE "learner_lesson_progress" (
	"learner_id" uuid NOT NULL,
	"lesson_id" text NOT NULL,
	"topic_id" text NOT NULL,
	"status" text DEFAULT 'not_started' NOT NULL,
	"last_visited_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learner_lesson_progress_learner_id_lesson_id_pk" PRIMARY KEY("learner_id","lesson_id"),
	CONSTRAINT "llp_status_check" CHECK ("learner_lesson_progress"."status" IN ('not_started', 'in_progress', 'completed'))
);
--> statement-breakpoint
CREATE TABLE "learners" (
	"learner_id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workos_user_id" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"email_verified_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "learners_workos_user_id_unique" UNIQUE("workos_user_id"),
	CONSTRAINT "learners_status_check" CHECK ("learners"."status" IN ('active', 'suspended'))
);
--> statement-breakpoint
CREATE TABLE "lessons" (
	"lesson_id" text PRIMARY KEY NOT NULL,
	"topic_id" text NOT NULL,
	"sort_order" smallint NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"exam_domain" smallint,
	"task_statement_id" text,
	"exam_scenario" text,
	"widget_engine_id" text NOT NULL,
	"content_hash" text NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lessons_slug_unique" UNIQUE("slug"),
	CONSTRAINT "lessons_topic_sort_unique" UNIQUE("topic_id","sort_order"),
	CONSTRAINT "lessons_exam_domain_check" CHECK ("lessons"."exam_domain" IS NULL OR "lessons"."exam_domain" BETWEEN 1 AND 5),
	CONSTRAINT "lessons_status_check" CHECK ("lessons"."status" IN ('draft', 'verified', 'retired'))
);
--> statement-breakpoint
CREATE TABLE "topics" (
	"topic_id" text PRIMARY KEY NOT NULL,
	"sort_order" smallint NOT NULL,
	"exam_domain" smallint,
	"title" text NOT NULL,
	"blueprint_version" text DEFAULT '1.2' NOT NULL,
	"status" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "topics_sort_order_unique" UNIQUE("sort_order"),
	CONSTRAINT "topics_exam_domain_check" CHECK ("topics"."exam_domain" IS NULL OR "topics"."exam_domain" BETWEEN 1 AND 5),
	CONSTRAINT "topics_status_check" CHECK ("topics"."status" IN ('draft', 'verified', 'retired'))
);
--> statement-breakpoint
ALTER TABLE "learner_lesson_progress" ADD CONSTRAINT "learner_lesson_progress_learner_id_learners_learner_id_fk" FOREIGN KEY ("learner_id") REFERENCES "public"."learners"("learner_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_topic_id_topics_topic_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."topics"("topic_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "llp_learner_topic_idx" ON "learner_lesson_progress" USING btree ("learner_id","topic_id");