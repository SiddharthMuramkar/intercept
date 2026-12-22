ALTER TABLE "learner_episodes" DROP CONSTRAINT "learner_episodes_kind_check";--> statement-breakpoint
UPDATE "learner_episodes" SET "episode_kind" = 'confusion' WHERE "episode_kind" IN ('struggle', 'misconception_hint', 'question');--> statement-breakpoint
UPDATE "learner_episodes" SET "episode_kind" = 'analogy_worked' WHERE "episode_kind" = 'synthesis';--> statement-breakpoint
ALTER TABLE "test_attempts" ADD COLUMN "flagged_item_ids" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "tutor_messages" ADD COLUMN "rag_chunks" jsonb;--> statement-breakpoint
ALTER TABLE "learner_episodes" ADD CONSTRAINT "learner_episodes_kind_check" CHECK ("learner_episodes"."episode_kind" IN ('confusion', 'breakthrough', 'analogy_worked'));