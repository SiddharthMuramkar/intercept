-- Custom SQL migration: PostgreSQL 18 extensions & non-superuser runtime role
CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'intercept_app') THEN
    CREATE ROLE intercept_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO intercept_app;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION set_intercept_app_password(p_password text)
RETURNS void
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  EXECUTE format('ALTER ROLE intercept_app WITH LOGIN PASSWORD %L', p_password);
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION set_intercept_app_password(text) FROM PUBLIC;
