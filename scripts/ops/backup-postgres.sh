#!/usr/bin/env bash
# =============================================================================
# Intercept — Nightly VPS-Local PostgreSQL 18 Backup Script
# Spec #17 / ADR-0005 / ADR-0010
#
# Creates:
#   1. Custom-format database dump (`pg_dump -Fc`)
#   2. Cluster role & privilege dump (`pg_dumpall --roles-only`)
#   3. SHA-256 verification manifest (`*.sha256`)
#
# Storage & security invariants:
#   - Stored strictly OUTSIDE Docker volumes (default: /var/backups/intercept)
#   - `umask 077` + `chmod 700` dir + `chmod 600` on all dump & checksum files
#   - Verifies archive readability via `pg_restore --list` BEFORE pruning old backups
#   - Rolling retention defaults to 14 days (configurable via BACKUP_RETENTION_DAYS)
#
# EXPLICIT SINGLE-HOST LOSS CAVEAT (ADR-0005):
#   This script stores backups strictly locally on the single VPS to honor the
#   v1 VPS-only storage constraint. It protects against accidental table drops,
#   bad migrations, and operator mistakes, but does NOT protect against total
#   VPS or disk loss. Do NOT configure off-VPS storage (S3/R2/B2) without
#   explicit authorization.
# =============================================================================
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

BACKUP_DIR="${BACKUP_DIR:-/var/backups/intercept}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
POSTGRES_DB="${POSTGRES_DB:-intercept}"
POSTGRES_USER="${POSTGRES_USER:-intercept_migrator}"
POSTGRES_CONTAINER="${POSTGRES_CONTAINER:-}"
COMPOSE_FILE="${COMPOSE_FILE:-${REPO_ROOT}/docker-compose.yml}"
COMPOSE_ENV_FILE="${COMPOSE_ENV_FILE:-${REPO_ROOT}/.env}"
COMPOSE_SERVICE="${COMPOSE_SERVICE:-postgres}"
TIMESTAMP="${BACKUP_TIMESTAMP:-$(date -u +%Y%m%dT%H%M%SZ)}"

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

Options:
  --backup-dir <dir>        Host directory outside Docker volumes (default: ${BACKUP_DIR})
  --retention-days <days>   Rolling retention window in days (default: ${BACKUP_RETENTION_DAYS})
  --container <name>        Target Postgres container via docker exec (overrides docker compose)
  --db <name>               Database name (default: ${POSTGRES_DB})
  --user <role>             Superuser/migrator role (default: ${POSTGRES_USER})
  -h, --help                Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --backup-dir)
      BACKUP_DIR="$2"
      shift 2
      ;;
    --retention-days)
      BACKUP_RETENTION_DAYS="$2"
      shift 2
      ;;
    --container)
      POSTGRES_CONTAINER="$2"
      shift 2
      ;;
    --db)
      POSTGRES_DB="$2"
      shift 2
      ;;
    --user)
      POSTGRES_USER="$2"
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if ! [[ "${BACKUP_RETENTION_DAYS}" =~ ^[0-9]+$ ]] || [[ "${BACKUP_RETENTION_DAYS}" -lt 1 ]]; then
  echo "ERROR: BACKUP_RETENTION_DAYS must be a positive integer (got: ${BACKUP_RETENTION_DAYS})" >&2
  exit 2
fi

pg_exec() {
  if [[ -n "${POSTGRES_CONTAINER}" ]]; then
    docker exec -i "${POSTGRES_CONTAINER}" "$@"
  else
    local compose_args=(compose -f "${COMPOSE_FILE}")
    if [[ -f "${COMPOSE_ENV_FILE}" ]]; then
      compose_args+=(--env-file "${COMPOSE_ENV_FILE}")
    fi
    docker "${compose_args[@]}" exec -T "${COMPOSE_SERVICE}" "$@"
  fi
}

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

DUMP_FILE="${BACKUP_DIR}/${POSTGRES_DB}-${TIMESTAMP}.dump"
ROLES_FILE="${BACKUP_DIR}/roles-${TIMESTAMP}.sql"
CHECKSUM_FILE="${BACKUP_DIR}/backup-${TIMESTAMP}.sha256"

TMP_DUMP="${DUMP_FILE}.tmp.$$"
TMP_ROLES="${ROLES_FILE}.tmp.$$"
TMP_CHECKSUM="${CHECKSUM_FILE}.tmp.$$"

cleanup_tmp() {
  rm -f "${TMP_DUMP}" "${TMP_ROLES}" "${TMP_CHECKSUM}"
}
trap cleanup_tmp EXIT

echo "[backup-postgres] Starting VPS-local backup at ${TIMESTAMP} (db=${POSTGRES_DB}, dir=${BACKUP_DIR})"

# 1. Dump cluster roles (includes intercept_app NOBYPASSRLS role + password hashes)
pg_exec pg_dumpall --roles-only --username="${POSTGRES_USER}" > "${TMP_ROLES}"
if [[ ! -s "${TMP_ROLES}" ]]; then
  echo "ERROR: Roles dump is empty" >&2
  exit 1
fi
chmod 600 "${TMP_ROLES}"

# 2. Custom-format database dump (includes schema, data, grants/ACLs, pgvector indexes, FORCE RLS policies)
pg_exec pg_dump -Fc --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" > "${TMP_DUMP}"
if [[ ! -s "${TMP_DUMP}" ]]; then
  echo "ERROR: Custom-format database dump is empty" >&2
  exit 1
fi
chmod 600 "${TMP_DUMP}"

# 3. Verify custom-format archive integrity before publishing or pruning
pg_exec pg_restore --list < "${TMP_DUMP}" > /dev/null

# 4. Atomic publish with strict 0600 permissions
mv -f "${TMP_ROLES}" "${ROLES_FILE}"
mv -f "${TMP_DUMP}" "${DUMP_FILE}"
chmod 600 "${ROLES_FILE}" "${DUMP_FILE}"

# 5. Write SHA-256 verification manifest
(
  cd "${BACKUP_DIR}"
  sha256sum "$(basename "${ROLES_FILE}")" "$(basename "${DUMP_FILE}")"
) > "${TMP_CHECKSUM}"
chmod 600 "${TMP_CHECKSUM}"
mv -f "${TMP_CHECKSUM}" "${CHECKSUM_FILE}"
chmod 600 "${CHECKSUM_FILE}"

# 6. Rolling retention pruning (runs ONLY after verified fresh backup succeeds)
find "${BACKUP_DIR}" -maxdepth 1 -type f \
  \( -name "${POSTGRES_DB}-*.dump" -o -name "roles-*.sql" -o -name "backup-*.sha256" \) \
  -mtime +"${BACKUP_RETENTION_DAYS}" \
  -delete

echo "[backup-postgres] Verified backup complete:"
echo "  roles=${ROLES_FILE}"
echo "  dump=${DUMP_FILE}"
echo "  checksum=${CHECKSUM_FILE}"
echo "  retention_days=${BACKUP_RETENTION_DAYS}"
