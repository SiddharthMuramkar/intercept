-- Custom SQL migration: FORCE ROW LEVEL SECURITY + least-privilege grants for Lesson Test attempts and Learner Memory Layers 1-2.
-- Ledgers (answers, review log, Misconception events) are append-only for the application role: no UPDATE, no DELETE.
ALTER TABLE "test_attempts" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "test_attempts" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "test_attempts"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "test_attempts" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "test_attempts" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "test_attempt_answers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "test_attempt_answers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "test_attempt_answers"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "test_attempt_answers" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "test_attempt_answers" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_item_exposure" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_item_exposure" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_item_exposure"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_item_exposure" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_item_exposure" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_concept_state" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_concept_state" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_concept_state"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_concept_state" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_concept_state" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "concept_review_log" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "concept_review_log" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "concept_review_log"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "concept_review_log" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "concept_review_log" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_misconceptions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_misconceptions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_misconceptions"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_misconceptions" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_misconceptions" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_misconception_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_misconception_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_misconception_events"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_misconception_events" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "learner_misconception_events" TO intercept_app;
