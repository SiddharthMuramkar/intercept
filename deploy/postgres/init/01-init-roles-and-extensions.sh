#!/usr/bin/env bash
# Initializes required PostgreSQL 18 extensions and the non-superuser RLS runtime
# role (`intercept_app`) on fresh database volume creation.
set -euo pipefail

APP_USER="${POSTGRES_APP_USER:-intercept_app}"
APP_PASSWORD="${POSTGRES_APP_PASSWORD:-${INTERCEPT_APP_DB_PASSWORD:-}}"

if [[ -z "${APP_PASSWORD}" ]]; then
  echo "ERROR: POSTGRES_APP_PASSWORD must be set for initial Postgres bootstrap." >&2
  exit 1
fi

psql -v ON_ERROR_STOP=1 --username "${POSTGRES_USER}" --dbname "${POSTGRES_DB}" \
  -v app_user="${APP_USER}" \
  -v app_password="${APP_PASSWORD}" <<'SQL'
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

SELECT format(
  'CREATE ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L',
  :'app_user',
  :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'app_user') \gexec

SELECT format(
  'ALTER ROLE %I WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD %L',
  :'app_user',
  :'app_password'
) \gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), :'app_user') \gexec
SELECT format('GRANT USAGE ON SCHEMA public TO %I', :'app_user') \gexec
SELECT format('GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %I', :'app_user') \gexec
SELECT format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %I', :'app_user') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %I', :'app_user') \gexec
SELECT format('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %I', :'app_user') \gexec

-- Isolated schema owned by pg-boss 12 worker (excluded from Drizzle schema diffs)
CREATE SCHEMA IF NOT EXISTS pgboss;
SELECT format('GRANT USAGE, CREATE ON SCHEMA pgboss TO %I', :'app_user') \gexec
SQL
