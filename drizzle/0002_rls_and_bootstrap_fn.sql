-- Custom SQL migration: FORCE ROW LEVEL SECURITY, least-privilege grants & Learner bootstrap function
ALTER TABLE "learners" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learners" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learners"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
CREATE POLICY "learners_owner_bootstrap" ON "learners"
  FOR ALL TO CURRENT_USER
  USING (true)
  WITH CHECK (true);
--> statement-breakpoint
ALTER TABLE "learner_lesson_progress" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "learner_lesson_progress" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "learner_isolation" ON "learner_lesson_progress"
  FOR ALL TO intercept_app
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION resolve_or_create_learner(
  p_workos_user_id text,
  p_email_verified_at timestamptz
)
RETURNS TABLE (
  learner_id uuid,
  workos_user_id text,
  status text,
  email_verified_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_workos_user_id IS NULL OR length(trim(p_workos_user_id)) = 0 THEN
    RAISE EXCEPTION 'workos_user_id must be non-empty';
  END IF;

  IF p_email_verified_at IS NULL THEN
    RAISE EXCEPTION 'email_verified_at is required before provisioning a Learner';
  END IF;

  RETURN QUERY
  INSERT INTO public.learners (workos_user_id, email_verified_at)
  VALUES (p_workos_user_id, p_email_verified_at)
  ON CONFLICT ON CONSTRAINT learners_workos_user_id_unique DO UPDATE
    SET email_verified_at = LEAST(public.learners.email_verified_at, EXCLUDED.email_verified_at),
        updated_at = now()
  RETURNING
    public.learners.learner_id,
    public.learners.workos_user_id,
    public.learners.status,
    public.learners.email_verified_at,
    public.learners.created_at,
    public.learners.updated_at;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION resolve_or_create_learner(text, timestamptz) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION resolve_or_create_learner(text, timestamptz) TO intercept_app;
--> statement-breakpoint
REVOKE ALL ON TABLE "learners" FROM PUBLIC;
--> statement-breakpoint
REVOKE ALL ON TABLE "learner_lesson_progress" FROM PUBLIC;
--> statement-breakpoint
GRANT SELECT, UPDATE ON TABLE "learners" TO intercept_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE "learner_lesson_progress" TO intercept_app;
--> statement-breakpoint
GRANT SELECT ON TABLE "topics" TO intercept_app;
--> statement-breakpoint
GRANT SELECT ON TABLE "lessons" TO intercept_app;
