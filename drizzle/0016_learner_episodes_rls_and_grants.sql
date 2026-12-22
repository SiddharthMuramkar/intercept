-- Custom SQL migration: FORCE ROW LEVEL SECURITY + least-privilege grants for Layer 3-4 Learner Memory,
-- isolated pgboss schema bootstrap for non-superuser worker, and minimal SECURITY DEFINER sweep functions.
ALTER TABLE "learner_episodes" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_episodes" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_episodes"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_episodes" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "learner_episodes" TO intercept_app;
--> statement-breakpoint
ALTER TABLE "tutor_session_summaries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "tutor_session_summaries" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "tutor_session_summaries"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
REVOKE ALL ON TABLE "tutor_session_summaries" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "tutor_session_summaries" TO intercept_app;
--> statement-breakpoint
-- Isolated pg-boss 12 schema (excluded from Drizzle diffs via schemaFilter: ["public"]).
CREATE SCHEMA IF NOT EXISTS pgboss;
--> statement-breakpoint
GRANT USAGE, CREATE ON SCHEMA pgboss TO intercept_app;
--> statement-breakpoint
-- Minimal SECURITY DEFINER discovery functions so the non-superuser worker can locate
-- idle open sessions and stale reasoning rows without granting bypass RLS or exposing transcripts.
CREATE OR REPLACE FUNCTION list_idle_tutor_sessions_for_extraction(
  p_cutoff timestamptz,
  p_limit integer DEFAULT 50
)
RETURNS TABLE (
  tutor_session_id uuid,
  learner_id uuid
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT ts.tutor_session_id, ts.learner_id
  FROM tutor_sessions ts
  WHERE ts.status = 'active'
    AND ts.extraction_status = 'pending'
    AND ts.last_activity_at < p_cutoff
  ORDER BY ts.last_activity_at ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 50), 200));
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION list_idle_tutor_sessions_for_extraction(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION list_idle_tutor_sessions_for_extraction(timestamptz, integer) TO intercept_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION list_learners_with_stale_reasoning(
  p_cutoff timestamptz,
  p_limit integer DEFAULT 100
)
RETURNS TABLE (
  learner_id uuid
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT ts.learner_id
  FROM tutor_sessions ts
  WHERE ts.reasoning_pruned_at IS NULL
    AND ts.last_activity_at < p_cutoff
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 500));
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION list_learners_with_stale_reasoning(timestamptz, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION list_learners_with_stale_reasoning(timestamptz, integer) TO intercept_app;
