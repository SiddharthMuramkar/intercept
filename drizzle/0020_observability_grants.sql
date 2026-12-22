-- Custom SQL migration: explicit least-privilege grants for Issue #28 observability tables.
-- Zero PII / zero Learner-owned data (non-learner operational tables following 0017/0018 pattern).

-- Append-only per-HTTP-call telemetry: no UPDATE grant; DELETE allowed strictly for 90-day retention pruner.
REVOKE ALL ON TABLE "ai_call_telemetry" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON TABLE "ai_call_telemetry" TO intercept_app;
--> statement-breakpoint
REVOKE ALL ON SEQUENCE "ai_call_telemetry_id_seq" FROM PUBLIC;
--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE "ai_call_telemetry_id_seq" TO intercept_app;
--> statement-breakpoint
-- Indefinite daily rollups: no DELETE grant for runtime role.
REVOKE ALL ON TABLE "ai_telemetry_daily" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "ai_telemetry_daily" TO intercept_app;
--> statement-breakpoint
-- Persistent 15-minute cooldown alert states: no DELETE grant for runtime role.
REVOKE ALL ON TABLE "ops_alert_states" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "ops_alert_states" TO intercept_app;
--> statement-breakpoint
-- Worker heartbeat table: no DELETE grant for runtime role.
REVOKE ALL ON TABLE "ops_service_heartbeats" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "ops_service_heartbeats" TO intercept_app;
