-- Custom SQL migration: FORCE ROW LEVEL SECURITY, least-privilege grants, and default circuit breaker rows
-- for Issue #27 (per-Learner quotas, active-stream leases, global daily AI spend, and billing latch).

ALTER TABLE "learner_active_streams" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_active_streams" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_active_streams"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_active_streams" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "learner_active_streams" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_daily_usage" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_daily_usage" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_daily_usage"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_daily_usage" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_daily_usage" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "learner_turn_events" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_turn_events" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_turn_events"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_turn_events" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_turn_events" TO intercept_app;
--> statement-breakpoint
REVOKE ALL ON SEQUENCE "learner_turn_events_id_seq" FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "learner_turn_events_id_seq" TO intercept_app;
--> statement-breakpoint
-- Global operational tables (zero PII; no PUBLIC access; no DELETE for runtime role).
REVOKE ALL ON TABLE "global_daily_ai_spend" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "global_daily_ai_spend" TO intercept_app;
--> statement-breakpoint
REVOKE ALL ON TABLE "system_circuit_breakers" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "system_circuit_breakers" TO intercept_app;
--> statement-breakpoint
INSERT INTO "system_circuit_breakers" ("breaker_key", "state", "failure_count", "meta")
VALUES
  ('global_ai_daily', 'closed', 0, '{}'::jsonb),
  ('lithosai_billing_402', 'closed', 0, '{}'::jsonb),
  ('tutor_manual_pause', 'closed', 0, '{}'::jsonb),
  ('parallel_upstream', 'closed', 0, '{}'::jsonb),
  ('tei_local', 'closed', 0, '{}'::jsonb)
ON CONFLICT ("breaker_key") DO NOTHING;
