-- Custom SQL migration: FORCE ROW LEVEL SECURITY + least-privilege grants for Scenario Drills.
-- `scenario_drill_answers` is append-only for the application role (no UPDATE, no DELETE);
-- `scenario_drills` allows SELECT, INSERT, UPDATE (counters/status/completed_at); no DELETE.
ALTER TABLE "scenario_drills" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "scenario_drills" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "scenario_drills"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "scenario_drills" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "scenario_drills" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "scenario_drill_answers" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "scenario_drill_answers" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "scenario_drill_answers"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "scenario_drill_answers" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT ON TABLE "scenario_drill_answers" TO intercept_app;
