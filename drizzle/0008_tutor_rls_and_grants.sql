-- Custom SQL migration: FORCE ROW LEVEL SECURITY + least-privilege grants for Tutor Sessions & Messages.
-- Application role needs SELECT, INSERT, UPDATE (for counters, status, rollover link, and reasoning_content null-out); NO DELETE.
ALTER TABLE "tutor_sessions" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tutor_sessions" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "tutor_sessions"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "tutor_sessions" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "tutor_sessions" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "tutor_messages" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tutor_messages" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "tutor_messages"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "tutor_messages" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "tutor_messages" TO intercept_app;
