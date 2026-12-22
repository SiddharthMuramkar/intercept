-- Custom SQL migration: FORCE ROW LEVEL SECURITY + least-privilege grants for Mock Exam sessions and items.
-- Application role needs SELECT, INSERT, UPDATE (autosave, Flag for Review, on-demand delivery timestamp, finalization); NO DELETE.
ALTER TABLE "mock_exam_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "mock_exam_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "mock_exam_sessions"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "mock_exam_sessions" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "mock_exam_sessions" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "mock_exam_items" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "mock_exam_items" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "mock_exam_items"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "mock_exam_items" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "mock_exam_items" TO intercept_app;
