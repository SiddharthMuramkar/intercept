# Intercept — Single-VPS Operations Runbook (Spec #17 / ADR-0005 / ADR-0010)

## 1. Container Topology & Network Isolation

All services run on a single Ubuntu 24.04 VPS (8 vCPU AMD EPYC 9354P with AVX-512/VNNI/BF16, 31 GiB RAM) via `docker-compose.yml`:

- **`caddy` (`caddy:2.11-alpine`)**: Terminates HTTPS (HTTP/2 & HTTP/3) on host ports `80/tcp`, `443/tcp`, `443/udp` using runtime `{$APP_DOMAIN}` in `deploy/Caddyfile`. Sanitizes `X-Forwarded-For` from the real TCP peer (do not enable `trusted_proxies` unless a CDN/LB is explicitly placed in front of Caddy). Uses `lb_try_duration 15s` and **intentionally omits `flush_interval -1`** so closing a browser tab cancels upstream LithosAI Kimi K3.1 Pro SSE streams cleanly.
- **`app` (`node:26.15.1-trixie-slim`, Next.js 16.5 standalone)**: Zero host-published ports. Connects to `edge` (for Caddy ingress + WorkOS/LithosAI/Parallel HTTPS egress) and `internal`. Depends on `postgres: service_healthy` only (never hard-blocks on `tei` so core study stays `200` during TEI outages). Receives `WORKOS_REDIRECT_URI`, `APP_URL`, and all secrets strictly at runtime — zero baked `NEXT_PUBLIC_*` URLs. Never receives `DATABASE_MIGRATION_URL`.
- **`worker` (same image as `app`, command `node dist/worker.js`)**: Runs `pg-boss` v12 jobs in the `pgboss` schema (`src/worker/queues.ts`, `src/worker/runtime.ts`):
  - `learner-session-extract` (with dead-letter queue `learner-session-extract-dlq`; `policy: "exclusive"`, `singletonKey = tutorSessionId`, `groupConcurrency: 1` per **Learner**, `retryLimit: 5`, `60s` exponential backoff)
  - `tutor-idle-session-sweep` (`*/2 * * * *` UTC — every 2 minutes; closes open **Tutor Sessions** past 10m idle timeout and enqueues extraction)
  - `tutor-reasoning-prune` (`15 * * * *` UTC — hourly at `:15`; nulls `reasoning_content` past 24h inactivity under `FORCE ROW LEVEL SECURITY`)
  - `ai-telemetry-daily-rollup` (`15 0 * * *` UTC — nightly at `00:15 UTC`; aggregates raw `ai_call_telemetry` into indefinite `ai_telemetry_daily` and prunes raw rows older than 90 days)
  - `ops-alert-sweep` (`*/1 * * * *` UTC — every 1 minute; evaluates incident conditions and dispatches deduplicated webhook alerts via `OPS_ALERT_WEBHOOK_URL`)
  - **Heartbeat & container liveness**: Every `30s`, writes to `ops_service_heartbeats` in Postgres and then atomically writes epoch ms to `WORKER_HEARTBEAT_FILE` (default `/tmp/intercept-worker-heartbeat`). Docker Compose `worker.healthcheck` verifies the file exists and its timestamp is `< 120s` old via `node -e` (zero extra DB connections, safe for non-root `USER intercept`). Graceful shutdown unlinks the heartbeat file and uses `stop_grace_period: 30s` exceeding `boss.stop({ graceful: true, timeout: 25_000 })`.
- **`postgres` (`pgvector/pgvector:1.0.0-pg18-trixie`)**: Attached **strictly** to the `internal: true` Docker network with **zero host-published ports** (avoids Docker/UFW iptables bypass and avoids colliding with any host `127.0.0.1:5432` listener). Mounts `postgres_data:/var/lib/postgresql` (PostgreSQL 18 breaking change — **never** mount `/var/lib/postgresql/data`) with `shm_size: 2g`.
- **`tei` (`ghcr.io/huggingface/text-embeddings-inference:cpu-1.10`)**: Serves `Qwen/Qwen3-Embedding-0.6B` strictly on `internal: true` with zero host-published ports. If TEI restarts or degrades, live **Tutor** retrieval automatically falls back to PostgreSQL lexical-only (`fts_en` + `fts_code` + `pg_trgm`) while `GET /api/health` stays `200`.

## 2. First-Time VPS Setup Checklist

1. Configure host UFW firewall to allow only `22/tcp`, `80/tcp`, `443/tcp`, and `443/udp`.
2. Configure Docker daemon log rotation from `deploy/docker/daemon.json.example` → `/etc/docker/daemon.json` and restart Docker.
3. Copy `.env.example` → `.env`, restrict permissions (`chmod 600 .env`), and populate production secrets:
   - Configure all three WorkOS AuthKit dashboard URLs: Redirect (`https://<domain>/callback`), Initiate Login (`https://<domain>/login`), and Default Sign-out URI.
   - Set `ADMIN_WORKOS_USER_IDS` (comma-separated WorkOS user IDs) and a strong random `OPS_HEALTH_TOKEN`. Optionally set `OPS_ALERT_WEBHOOK_URL` for P1/P2 incident & recovery alerts.
   - Verify `ALLOW_E2E_AUTH_SEED=false` and `WORKOS_COOKIE_MAX_AGE=2592000`.
4. Build and start the stack:
   ```bash
   docker compose build
   docker compose up -d
   ```
5. Run Drizzle migrations, idempotent curriculum sync, and optional curated RAG ingestion using `DATABASE_MIGRATION_URL` (the `intercept_migrator` role). The runner image bundles standalone ESM CLIs in `/app/dist` (`dist/migrate.js`, `dist/curriculum-sync.js`, `dist/rag-ingest.js`) so no `tsx` or `src/` directory is required at runtime, and `DATABASE_MIGRATION_URL` stays strictly out of the long-running `app` and `worker` containers:
   ```bash
   set -a && source .env && set +a

   # 1. Apply Drizzle migrations from /app/drizzle and sync intercept_app password
   docker compose run --rm \
     -e DATABASE_MIGRATION_URL \
     -e INTERCEPT_APP_DB_PASSWORD \
     app node dist/migrate.js

   # 2. Verify and idempotently sync bundled curriculum (never deletes historical rows)
   docker compose run --rm \
     -e DATABASE_MIGRATION_URL \
     app node dist/curriculum-sync.js

   # 3. Ingest curated non-assessment RAG sources (pass --skip-embeddings if TEI is not ready yet;
   #    mount host cached-docs / exam-guide dirs outside /app and pass RAG_CACHED_DOCS_DIR / RAG_EXAM_GUIDE_DIR if present)
   docker compose run --rm \
     -e DATABASE_MIGRATION_URL \
     -e TEI_URL \
     -e TEI_MODEL_ID \
     app node dist/rag-ingest.js
   ```

## 3. VPS-Local Automated Backups & Restore Drills

### Explicit Single-Host Loss Caveat (ADR-0005)
> **WARNING:** In v1, backups are stored **strictly locally on the VPS** at `/var/backups/intercept/` (outside Docker volumes) to honor the VPS-only storage constraint. This protects against accidental table drops, bad migrations, and operator mistakes, **but does NOT protect against total VPS or disk loss**. Do **not** configure off-VPS backup uploads (S3/R2/B2) without explicit authorization.

### Install Nightly Backups & Periodic Restore Drills (systemd)
```bash
sudo mkdir -p /var/backups/intercept && sudo chmod 700 /var/backups/intercept
sudo cp deploy/systemd/intercept-backup.{service,timer} /etc/systemd/system/
sudo cp deploy/systemd/intercept-restore-drill.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now intercept-backup.timer intercept-restore-drill.timer
```
*(Alternatively, install `deploy/cron/intercept-backup.cron` to `/etc/cron.d/intercept-backup` — do not enable both.)*

### Run Manual Backup or Restore Drill
```bash
# Manual backup
sudo /opt/intercept/scripts/ops/backup-postgres.sh

# Verify latest production backup in a disposable PG18 + pgvector container
sudo /opt/intercept/scripts/ops/restore-drill.sh --backup-dir /var/backups/intercept

# Self-contained end-to-end backup + restore + HNSW + FORCE RLS verification drill
bash scripts/ops/restore-drill.sh --self-test
```

## 4. Health Monitoring, Alerting, `/admin/ops` & Live Contract Smoke Verification

- **Public liveness (`GET /api/health`)**: Returns `200` when Next.js and Postgres `SELECT 1` succeed. Deliberately stays `200` during LithosAI, Parallel, or TEI outages so Caddy never interrupts core study (**Lessons**, **Widgets**, **Tests**, **Scenario Drills**, **Mock Exams**).
- **Deep ops health (`GET /api/health/deep`)**: Requires either an authenticated operator session (`ADMIN_WORKOS_USER_IDS`) or `Authorization: Bearer $OPS_HEALTH_TOKEN` (constant-time verified). Reports per-subsystem `healthy | degraded | unhealthy` status across `postgres`, `tei`, `pgBoss` (including worker DB heartbeat staleness `> 5m` and DLQ count), `circuitBreakers`, `dailySpend` (`80%` soft-shed / `100%` open against `GLOBAL_DAILY_AI_BUDGET_USD`), and `disk`.
  - **Disk probe note**: `readHostDiskUsage` probes `process.cwd()` (`/app` inside the container, sharing the single-VPS root filesystem). Thresholds alert `degraded` at `> 85%` used and `unhealthy` at `> 95%` used.
- **Operator dashboard (`/admin/ops`)**: Gated strictly by `ADMIN_WORKOS_USER_IDS` (non-operators see access denied and API endpoints reject them). Surfaces 24h AI telemetry (including multi-turn prefix cache hit % and p50/p95 latencies), 14-day `ai_telemetry_daily` rollups, `pg-boss` queue/DLQ status, alert states, and controls for:
  - Circuit breaker reset / daily UTC spend override (`POST /api/admin/circuit-breakers/reset`)
  - LithosAI `402` **Test & Resume** (`POST /api/admin/ops/test-and-resume`) — sends a single 0-retry billing probe; clears the `lithosai_billing_402` latch and emits an immediate recovery webhook on success, or leaves the latch open with error feedback on failure.
- **Alert webhook setup (`OPS_ALERT_WEBHOOK_URL`)**: Set to an HTTPS/HTTP JSON webhook endpoint (Discord/Slack/ntfy-compatible) to receive deduplicated P1/P2 incident alerts (15-minute cooldown while firing) and immediate recovery notifications from the 1-minute `ops-alert-sweep` worker job and `401`/`402` triggers. Leave empty to disable outbound webhook delivery.
- **Manual opt-in live contract smoke test** (strictly excluded from PR CI):
  ```bash
  INTERCEPT_RUN_LIVE_SMOKE=1 node scripts/ops/live-contract-smoke.ts
  ```
  Verifies WorkOS Staging OAuth redirect/API contract and LithosAI `moonshotai/Kimi-K3.1-Pro-ultra` 5-number Preserved Thinking replay + empty-choices final `usage` frame shape.

## 5. Future Zero-Downtime Upgrade Path

In v1, a single `app` container plus Caddy `lb_try_duration 15s` briefly disconnects active **Tutor** SSE streams during container recreate (clients reconnect cleanly). When concurrent **Learner** load justifies zero-dropped-SSE deploys, add `app-blue` / `app-green` upstreams in `deploy/Caddyfile` and drain old streams before switching.
