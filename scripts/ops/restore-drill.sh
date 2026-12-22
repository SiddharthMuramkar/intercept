#!/usr/bin/env bash
# =============================================================================
# Intercept — Disposable-Container PostgreSQL 18 Backup & Restore Drill
# Spec #17 / ADR-0005 / ADR-0010
#
# Modes:
#   1. Existing backup verification (default / scheduled VPS quarterly drill):
#        restore-drill.sh --backup-dir /var/backups/intercept
#      OR:
#        restore-drill.sh --roles-file <path> --dump-file <path>
#
#   2. Self-contained end-to-end backup + restore verification (`--self-test`):
#        restore-drill.sh --self-test [--keep-backup-dir <dir>]
#      Spins up a disposable source PG18 + pgvector 1.0.0 container on a random
#      free localhost port, seeds representative Intercept tables (`learners`,
#      `concepts`, `rag_chunks` with `halfvec(1024)` + HNSW `halfvec_cosine_ops`
#      + dual `tsvector` + `pg_trgm`, and `learner_concept_state` with
#      `FORCE ROW LEVEL SECURITY` + `intercept_app` `NOBYPASSRLS` role), runs
#      `scripts/ops/backup-postgres.sh`, spins up a fresh disposable target
#      PG18 + pgvector 1.0.0 container on another random free localhost port,
#      restores roles + dump, and verifies:
#        - Exact row counts across all tables
#        - `pgvector` 1.0.0 + `pg_trgm` extensions restored
#        - `halfvec(1024)` HNSW index rebuilt, valid (`indisvalid = true`),
#          and returns expected top-K cosine neighbor with `SET LOCAL hnsw.iterative_scan`
#        - `intercept_app` non-superuser `NOBYPASSRLS` role restored
#        - `FORCE ROW LEVEL SECURITY` (`relrowsecurity` + `relforcerowsecurity`)
#          and `learner_isolation` policies active and enforced at runtime
#
# Safety invariants:
#   - Always binds disposable containers to `-p 127.0.0.1:0:5432` (random port)
#   - NEVER touches host port 5432 or any existing container (e.g., `foa-pg`)
#   - Labels all disposable containers `--label intercept-test=true` plus a
#     unique `intercept-drill-run=<id>` label and tears down ONLY containers
#     created by this invocation via `trap cleanup EXIT`.
# =============================================================================
set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"

PG_IMAGE="${PG_IMAGE:-pgvector/pgvector:1.0.0-pg18-trixie}"
POSTGRES_DB="${POSTGRES_DB:-intercept}"
POSTGRES_USER="${POSTGRES_USER:-intercept_migrator}"
POSTGRES_APP_USER="${POSTGRES_APP_USER:-intercept_app}"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/intercept}"
ROLES_FILE=""
DUMP_FILE=""
SELF_TEST="false"
KEEP_BACKUP_DIR=""
DRILL_RUN_ID="${DRILL_RUN_ID:-drill-$(date -u +%Y%m%dT%H%M%SZ)-$$-${RANDOM}}"

usage() {
  cat <<EOF
Usage: $(basename "$0") [options]

Options:
  --self-test                 Run full source->backup->target restore verification drill
  --keep-backup-dir <dir>     (With --self-test) write backup artifacts to <dir> instead of ephemeral tmpdir
  --backup-dir <dir>          Restore latest backup pair from <dir> (default: ${BACKUP_DIR})
  --roles-file <path>         Explicit roles SQL dump to restore
  --dump-file <path>          Explicit custom-format .dump file to restore
  --image <image>             Postgres image (default: ${PG_IMAGE})
  --db <name>                 Database name (default: ${POSTGRES_DB})
  --user <role>               Database owner role (default: ${POSTGRES_USER})
  -h, --help                  Show this help
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --self-test)
      SELF_TEST="true"
      shift
      ;;
    --keep-backup-dir)
      KEEP_BACKUP_DIR="$2"
      shift 2
      ;;
    --backup-dir)
      BACKUP_DIR="$2"
      shift 2
      ;;
    --roles-file)
      ROLES_FILE="$2"
      shift 2
      ;;
    --dump-file)
      DUMP_FILE="$2"
      shift 2
      ;;
    --image)
      PG_IMAGE="$2"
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

CREATED_CONTAINERS=()
TEMP_WORKDIR=""

cleanup() {
  local exit_code=$?
  for cid in "${CREATED_CONTAINERS[@]}"; do
    docker rm -f -v "${cid}" >/dev/null 2>&1 || true
  done
  # Defense-in-depth: also remove any container tagged exclusively with this run's unique DRILL_RUN_ID
  local run_cids
  run_cids="$(docker ps -a -q --filter "label=intercept-drill-run=${DRILL_RUN_ID}" 2>/dev/null || true)"
  if [[ -n "${run_cids}" ]]; then
    # shellcheck disable=SC2086
    docker rm -f -v ${run_cids} >/dev/null 2>&1 || true
  fi
  if [[ -n "${TEMP_WORKDIR}" && -d "${TEMP_WORKDIR}" ]]; then
    rm -rf "${TEMP_WORKDIR}"
  fi
  exit "${exit_code}"
}
trap cleanup EXIT

wait_for_pg() {
  local container="$1"
  local user="$2"
  local db="$3"
  local attempts=60
  for ((i=1; i<=attempts; i++)); do
    if docker exec "${container}" pg_isready -h 127.0.0.1 -U "${user}" -d "${db}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.5
  done
  echo "ERROR: Timed out waiting for PostgreSQL container ${container} to become ready" >&2
  docker logs "${container}" >&2 || true
  return 1
}

start_disposable_pg() {
  local suffix="$1"
  local superuser="$2"
  local superpass="$3"
  local dbname="$4"
  shift 4

  local cname="intercept-${DRILL_RUN_ID}-${suffix}"
  docker run -d \
    --name "${cname}" \
    --label intercept-test=true \
    --label "intercept-drill-run=${DRILL_RUN_ID}" \
    --shm-size=2g \
    -p 127.0.0.1:0:5432 \
    -e "POSTGRES_USER=${superuser}" \
    -e "POSTGRES_PASSWORD=${superpass}" \
    -e "POSTGRES_DB=${dbname}" \
    "$@" \
    "${PG_IMAGE}" >/dev/null

  CREATED_CONTAINERS+=("${cname}")
  wait_for_pg "${cname}" "${superuser}" "${dbname}"
  local mapped_port
  mapped_port="$(docker port "${cname}" 5432/tcp | head -n 1)"
  echo "[restore-drill] Started disposable container ${cname} on ${mapped_port} (${PG_IMAGE})" >&2
  echo "${cname}"
}

APP_PASSWORD="drill-app-pass-${RANDOM}-$$"
MIGRATOR_PASSWORD="drill-mig-pass-${RANDOM}-$$"
BOOTSTRAP_PASSWORD="drill-boot-pass-${RANDOM}-$$"
LEARNER_A_ID="11111111-1111-4111-8111-111111111111"
LEARNER_B_ID="22222222-2222-4222-8222-222222222222"

if [[ "${SELF_TEST}" == "true" ]]; then
  if [[ -n "${KEEP_BACKUP_DIR}" ]]; then
    WORK_BACKUP_DIR="${KEEP_BACKUP_DIR}"
  else
    TEMP_WORKDIR="$(mktemp -d)"
    WORK_BACKUP_DIR="${TEMP_WORKDIR}/backups"
  fi
  mkdir -p "${WORK_BACKUP_DIR}"

  # 1. Start disposable source PG18 + pgvector 1.0.0 container with init script
  SRC_CONTAINER="$(start_disposable_pg "src" "${POSTGRES_USER}" "${MIGRATOR_PASSWORD}" "${POSTGRES_DB}" \
    -e "POSTGRES_APP_USER=${POSTGRES_APP_USER}" \
    -e "POSTGRES_APP_PASSWORD=${APP_PASSWORD}" \
    -v "${REPO_ROOT}/deploy/postgres/init:/docker-entrypoint-initdb.d:ro")"
  CREATED_CONTAINERS+=("${SRC_CONTAINER}")

  # 2. Seed representative Intercept schema (pgvector halfvec(1024) HNSW + FTS + FORCE RLS)
  docker exec -i "${SRC_CONTAINER}" psql -v ON_ERROR_STOP=1 \
    --username="${POSTGRES_USER}" --dbname="${POSTGRES_DB}" <<SQL
CREATE TABLE learners (
  learner_id uuid PRIMARY KEY,
  workos_user_id text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active',
  email_verified_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE concepts (
  concept_id text PRIMARY KEY,
  exam_domain smallint NOT NULL CHECK (exam_domain BETWEEN 1 AND 5),
  title text NOT NULL
);

CREATE TABLE rag_chunks (
  id bigserial PRIMARY KEY,
  source_type text NOT NULL,
  doc_url text NOT NULL,
  doc_version text NOT NULL,
  heading_path text NOT NULL,
  body text NOT NULL,
  code_id_text text NOT NULL DEFAULT '',
  is_latest boolean NOT NULL DEFAULT true,
  fts_en tsvector GENERATED ALWAYS AS (to_tsvector('english', heading_path || ' ' || body)) STORED,
  fts_code tsvector GENERATED ALWAYS AS (to_tsvector('simple', code_id_text)) STORED,
  embedding halfvec(1024) NOT NULL,
  content_hash text NOT NULL
);

CREATE INDEX rag_chunks_emb_hnsw
  ON rag_chunks USING hnsw (embedding halfvec_cosine_ops)
  WITH (m = 16, ef_construction = 64)
  WHERE is_latest = true;
CREATE INDEX rag_chunks_fts_en_gin ON rag_chunks USING gin (fts_en) WHERE is_latest = true;
CREATE INDEX rag_chunks_fts_code_gin ON rag_chunks USING gin (fts_code) WHERE is_latest = true;
CREATE INDEX rag_chunks_code_trgm ON rag_chunks USING gin (code_id_text gin_trgm_ops) WHERE is_latest = true;

CREATE TABLE learner_concept_state (
  learner_id uuid NOT NULL REFERENCES learners(learner_id),
  concept_id text NOT NULL REFERENCES concepts(concept_id),
  exam_domain smallint NOT NULL CHECK (exam_domain BETWEEN 1 AND 5),
  stability double precision NOT NULL DEFAULT 1.0,
  stability_fast double precision NOT NULL DEFAULT 1.0,
  PRIMARY KEY (learner_id, concept_id)
);

ALTER TABLE learner_concept_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE learner_concept_state FORCE ROW LEVEL SECURITY;

CREATE POLICY learner_isolation ON learner_concept_state
  FOR ALL TO ${POSTGRES_APP_USER}
  USING (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid)
  WITH CHECK (learner_id = NULLIF(current_setting('app.current_learner_id', true), '')::uuid);

INSERT INTO learners (learner_id, workos_user_id) VALUES
  ('${LEARNER_A_ID}', 'user_workos_drill_a'),
  ('${LEARNER_B_ID}', 'user_workos_drill_b');

INSERT INTO concepts (concept_id, exam_domain, title) VALUES
  ('d1.loop.stop_reason_handling', 1, 'Agentic Loop stop_reason Handling'),
  ('d3.ci.max_turns_budget_caps', 3, 'Headless CI --max-turns and --max-budget-usd');

-- Seed deterministic 1024-dim halfvec rows with distinct orthogonal directions
INSERT INTO rag_chunks (source_type, doc_url, doc_version, heading_path, body, code_id_text, embedding, content_hash)
VALUES
  (
    'exam_guide',
    'https://platform.claude.com/docs/en/agent-sdk/overview',
    '1.2',
    'Domain 1 > Agent Loop',
    'Continue looping while stop_reason equals tool_use; terminate cleanly on end_turn.',
    'stop_reason tool_use end_turn max_tokens',
    ('[' || array_to_string(ARRAY[1.0::real] || array_fill(0.0::real, ARRAY[1023]), ',') || ']')::halfvec(1024),
    'hash-chunk-1'
  ),
  (
    'claude_code_docs',
    'https://code.claude.com/docs/en/cli-reference',
    '2026-12',
    'Domain 3 > Headless CI',
    'Use claude -p with --max-turns and --max-budget-usd in non-interactive CI runs.',
    'claude -p --max-turns --max-budget-usd REVIEW.md',
    ('[' || array_to_string(ARRAY[0.0::real, 1.0::real] || array_fill(0.0::real, ARRAY[1022]), ',') || ']')::halfvec(1024),
    'hash-chunk-2'
  );

INSERT INTO learner_concept_state (learner_id, concept_id, exam_domain, stability, stability_fast) VALUES
  ('${LEARNER_A_ID}', 'd1.loop.stop_reason_handling', 1, 14.5, 6.2),
  ('${LEARNER_B_ID}', 'd3.ci.max_turns_budget_caps', 3, 21.0, 9.4);
SQL

  # 3. Execute real backup-postgres.sh against source container
  BACKUP_DIR="${WORK_BACKUP_DIR}" \
  POSTGRES_CONTAINER="${SRC_CONTAINER}" \
  POSTGRES_DB="${POSTGRES_DB}" \
  POSTGRES_USER="${POSTGRES_USER}" \
    bash "${SCRIPT_DIR}/backup-postgres.sh"

  ROLES_FILE="$(ls -1t "${WORK_BACKUP_DIR}"/roles-*.sql | head -n 1)"
  DUMP_FILE="$(ls -1t "${WORK_BACKUP_DIR}/${POSTGRES_DB}"-*.dump | head -n 1)"
  CHECKSUM_FILE="$(ls -1t "${WORK_BACKUP_DIR}"/backup-*.sha256 | head -n 1)"

  # Verify SHA-256 manifest before restoring
  (cd "${WORK_BACKUP_DIR}" && sha256sum -c "$(basename "${CHECKSUM_FILE}")" >/dev/null)
  echo "[restore-drill] Checksum verification passed: $(basename "${CHECKSUM_FILE}")"
else
  # Existing-backup verification mode
  if [[ -z "${ROLES_FILE}" ]]; then
    ROLES_FILE="$(ls -1t "${BACKUP_DIR}"/roles-*.sql 2>/dev/null | head -n 1 || true)"
  fi
  if [[ -z "${DUMP_FILE}" ]]; then
    DUMP_FILE="$(ls -1t "${BACKUP_DIR}/${POSTGRES_DB}"-*.dump 2>/dev/null | head -n 1 || true)"
  fi
  if [[ -z "${ROLES_FILE}" || ! -f "${ROLES_FILE}" || -z "${DUMP_FILE}" || ! -f "${DUMP_FILE}" ]]; then
    echo "ERROR: Could not locate roles SQL and custom .dump backup pair in ${BACKUP_DIR}" >&2
    exit 1
  fi
fi

# 4. Spin up a completely fresh disposable target PG18 + pgvector container
# Use distinct bootstrap superuser (`restore_bootstrap`) so pg_dumpall --roles-only
# cleanly restores BOTH the database owner role (`intercept_migrator`) and `intercept_app`
# under strict ON_ERROR_STOP=1 without colliding with the bootstrap superuser.
TGT_CONTAINER="$(start_disposable_pg "tgt" "restore_bootstrap" "${BOOTSTRAP_PASSWORD}" "postgres")"
CREATED_CONTAINERS+=("${TGT_CONTAINER}")

# 5. Restore cluster roles
docker exec -i "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 \
  --username="restore_bootstrap" --dbname="postgres" < "${ROLES_FILE}" >/dev/null

# 6. Create target database owned by POSTGRES_USER and restore custom-format dump
docker exec -i "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 \
  --username="restore_bootstrap" --dbname="postgres" \
  -c "CREATE DATABASE \"${POSTGRES_DB}\" OWNER \"${POSTGRES_USER}\";" >/dev/null

docker exec -i "${TGT_CONTAINER}" pg_restore \
  --exit-on-error \
  --username="restore_bootstrap" \
  --dbname="${POSTGRES_DB}" < "${DUMP_FILE}"

echo "[restore-drill] Roles and custom-format dump restored cleanly into ${TGT_CONTAINER}"

# 7. Verify extensions, HNSW indexes, roles, and FORCE ROW LEVEL SECURITY
PGVECTOR_VER="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
  -c "SELECT extversion FROM pg_extension WHERE extname = 'vector';")"
PGTRGM_VER="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
  -c "SELECT extversion FROM pg_extension WHERE extname = 'pg_trgm';")"

if [[ -z "${PGVECTOR_VER}" || -z "${PGTRGM_VER}" ]]; then
  echo "ERROR: Required extensions missing after restore (vector='${PGVECTOR_VER}', pg_trgm='${PGTRGM_VER}')" >&2
  exit 1
fi

APP_ROLE_FLAGS="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
  -c "SELECT rolsuper::text || ',' || rolbypassrls::text || ',' || rolcanlogin::text FROM pg_roles WHERE rolname = '${POSTGRES_APP_USER}';")"
if [[ "${APP_ROLE_FLAGS}" != "false,false,true" ]]; then
  echo "ERROR: Role ${POSTGRES_APP_USER} flags invalid after restore: '${APP_ROLE_FLAGS}' (expected false,false,true)" >&2
  exit 1
fi

HNSW_VALID_COUNT="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
  -c "SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_am am ON am.oid = c.relam WHERE am.amname = 'hnsw' AND i.indisvalid = true;")"
HNSW_INVALID_COUNT="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
  -c "SELECT count(*) FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid JOIN pg_am am ON am.oid = c.relam WHERE am.amname = 'hnsw' AND i.indisvalid = false;")"

if [[ "${HNSW_INVALID_COUNT}" != "0" ]]; then
  echo "ERROR: Found ${HNSW_INVALID_COUNT} invalid HNSW indexes after restore" >&2
  exit 1
fi

HNSW_VALID="true"
if [[ "${SELF_TEST}" == "true" && "${HNSW_VALID_COUNT}" -lt 1 ]]; then
  echo "ERROR: Expected at least 1 valid HNSW index in self-test restore, found ${HNSW_VALID_COUNT}" >&2
  exit 1
fi

FORCE_RLS_VERIFIED="true"
if [[ "${SELF_TEST}" == "true" ]]; then
  # Verify exact row counts
  ROW_COUNTS="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
    -c "SELECT (SELECT count(*) FROM learners) || ',' || (SELECT count(*) FROM concepts) || ',' || (SELECT count(*) FROM rag_chunks) || ',' || (SELECT count(*) FROM learner_concept_state);")"
  if [[ "${ROW_COUNTS}" != "2,2,2,2" ]]; then
    echo "ERROR: Restored row counts mismatch: got '${ROW_COUNTS}', expected '2,2,2,2'" >&2
    exit 1
  fi

  # Verify halfvec(1024) HNSW cosine distance retrieval over TCP using restored SCRAM-SHA-256 credentials
  TOP_HASH="$(docker exec -i -e "PGPASSWORD=${APP_PASSWORD}" "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 -tAq -h 127.0.0.1 --username="${POSTGRES_APP_USER}" --dbname="${POSTGRES_DB}" <<'SQL'
BEGIN;
SET LOCAL hnsw.iterative_scan = 'relaxed_order';
SET LOCAL hnsw.ef_search = 100;
SELECT content_hash
FROM rag_chunks
WHERE is_latest = true
ORDER BY embedding <=> ('[' || array_to_string(ARRAY[0.0::real, 1.0::real] || array_fill(0.0::real, ARRAY[1022]), ',') || ']')::halfvec(1024)
LIMIT 1;
COMMIT;
SQL
)"
  TOP_HASH="$(echo "${TOP_HASH}" | tr -d '[:space:]')"
  if [[ "${TOP_HASH}" != "hash-chunk-2" ]]; then
    echo "ERROR: Restored halfvec HNSW query returned '${TOP_HASH}', expected 'hash-chunk-2'" >&2
    exit 1
  fi

  # Verify FORCE ROW LEVEL SECURITY catalog flags
  RLS_FLAGS="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
    -c "SELECT relrowsecurity::text || ',' || relforcerowsecurity::text FROM pg_class WHERE relname = 'learner_concept_state';")"
  if [[ "${RLS_FLAGS}" != "true,true" ]]; then
    echo "ERROR: FORCE ROW LEVEL SECURITY flags missing on learner_concept_state: '${RLS_FLAGS}'" >&2
    exit 1
  fi

  # Runtime RLS isolation test under non-superuser intercept_app role:
  # 1) Unset app.current_learner_id -> 0 rows (fail-closed)
  UNSCOPED_CNT="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="${POSTGRES_APP_USER}" --dbname="${POSTGRES_DB}" \
    -c "SELECT count(*) FROM learner_concept_state;")"
  if [[ "${UNSCOPED_CNT}" != "0" ]]; then
    echo "ERROR: Unscoped intercept_app query leaked ${UNSCOPED_CNT} rows (expected fail-closed 0)" >&2
    exit 1
  fi

  # 2) Scoped to Learner A -> sees ONLY Learner A's concept
  SCOPED_A="$(docker exec -i "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 -tAq --username="${POSTGRES_APP_USER}" --dbname="${POSTGRES_DB}" <<SQL
BEGIN;
SELECT set_config('app.current_learner_id', '${LEARNER_A_ID}', true);
SELECT concept_id FROM learner_concept_state;
COMMIT;
SQL
)"
  # Strip the set_config output line; take the second line
  SCOPED_A_CONCEPT="$(echo "${SCOPED_A}" | tail -n 1 | tr -d '[:space:]')"
  if [[ "${SCOPED_A_CONCEPT}" != "d1.loop.stop_reason_handling" ]]; then
    echo "ERROR: Learner A RLS query returned '${SCOPED_A_CONCEPT}', expected 'd1.loop.stop_reason_handling'" >&2
    exit 1
  fi

  # 3) Scoped to Learner A attempting to INSERT row for Learner B -> MUST FAIL RLS check
  if docker exec -i "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 --username="${POSTGRES_APP_USER}" --dbname="${POSTGRES_DB}" >/dev/null 2>&1 <<SQL
BEGIN;
SELECT set_config('app.current_learner_id', '${LEARNER_A_ID}', true);
INSERT INTO learner_concept_state (learner_id, concept_id, exam_domain, stability, stability_fast)
VALUES ('${LEARNER_B_ID}', 'd1.loop.stop_reason_handling', 1, 1.0, 1.0);
COMMIT;
SQL
  then
    echo "ERROR: Cross-Learner INSERT succeeded under intercept_app! RLS WITH CHECK failed!" >&2
    exit 1
  fi

  # 4) Scoped to Learner B -> sees ONLY Learner B's concept
  SCOPED_B="$(docker exec -i "${TGT_CONTAINER}" psql -v ON_ERROR_STOP=1 -tAq --username="${POSTGRES_APP_USER}" --dbname="${POSTGRES_DB}" <<SQL
BEGIN;
SELECT set_config('app.current_learner_id', '${LEARNER_B_ID}', true);
SELECT concept_id FROM learner_concept_state;
COMMIT;
SQL
)"
  SCOPED_B_CONCEPT="$(echo "${SCOPED_B}" | tail -n 1 | tr -d '[:space:]')"
  if [[ "${SCOPED_B_CONCEPT}" != "d3.ci.max_turns_budget_caps" ]]; then
    echo "ERROR: Learner B RLS query returned '${SCOPED_B_CONCEPT}', expected 'd3.ci.max_turns_budget_caps'" >&2
    exit 1
  fi
else
  # Generic production-backup checks: verify every table with a policy enforces FORCE RLS
  WEAK_RLS="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
    -c "SELECT count(*) FROM pg_class c WHERE c.relrowsecurity = true AND c.relforcerowsecurity = false;")"
  if [[ "${WEAK_RLS}" != "0" ]]; then
    echo "ERROR: Found ${WEAK_RLS} RLS tables missing FORCE ROW LEVEL SECURITY after restore" >&2
    exit 1
  fi
  TOTAL_TABLES="$(docker exec "${TGT_CONTAINER}" psql -tAq --username="restore_bootstrap" --dbname="${POSTGRES_DB}" \
    -c "SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public';")"
  echo "[restore-drill] Restored public tables=${TOTAL_TABLES}, valid_hnsw_indexes=${HNSW_VALID_COUNT}"
fi

echo "RESTORE DRILL PASSED (pgvector=${PGVECTOR_VER}, pg_trgm=${PGTRGM_VER}, hnsw_index_valid=${HNSW_VALID}, hnsw_count=${HNSW_VALID_COUNT}, force_rls_verified=${FORCE_RLS_VERIFIED})"
