# Next.js Standalone on a Single Postgres 18 + pgvector Stack (Zero Redis, VPS-Only Storage)

Intercept runs as a **Next.js 16.5** App Router application (`output: "standalone"`, `proxy.ts`, React 19.3) paired with **Drizzle ORM `0.45.x`** (`pg` driver) and a single self-hosted **PostgreSQL 18.7 + `pgvector 1.0.0`** instance serving relational state, hybrid RAG (`halfvec(1024)` + dual `tsvector`/`pg_trgm`), 4-layer **Learner Memory** (FSRS-7 via `ts-fsrs`), reliability rate/quota tracking, and **`pg-boss` 12** background jobs in an isolated `pgboss` schema (zero Redis, zero separate vector database), fronted directly by **Caddy `2.11-alpine`** on one Ubuntu VPS with VPS-only local backups. We chose this over TanStack Start 1.0 + Nitro, Qdrant, and Redis to minimize operational failure modes on a single VPS and rely on WorkOS's flagship `@workos-inc/authkit-nextjs` SDK (`4.7.x`) rather than pre-1.0 alternatives.

## Considered Options

- **TanStack Start 1.0 + Nitro:** Stronger client-first routing DX and native `SIGTERM` hooks, rejected because `@workos/authkit-tanstack-react-start` (`0.12.2`) is still pre-1.0 and `nitro/vite` hosting remains under active development.
- **Dedicated vector DB (Qdrant) + Redis (BullMQ):** Rejected because at 500–10K curriculum chunks and single-VPS scale, separate data stores add dual-write drift, extra memory/backup surfaces, and operational complexity without measurable benefit over Postgres 18 + `pgvector` + `pg-boss`.
- **Off-VPS encrypted backups (S3/R2/B2):** Deferred to honor the VPS-only storage constraint for v1; nightly local `pg_dump -Fc` + `pg_dumpall --roles-only` outside Docker volumes protects against accidental drops or bad migrations, with the single-host loss limitation explicitly documented until off-VPS storage is authorized.

## Consequences

- Verify all pinned framework, ORM, SDK, and Docker image versions and peer-dependency compatibility before scaffolding implementation.
- Mount the Postgres 18 volume at `/var/lib/postgresql` (not `/var/lib/postgresql/data`) with `shm_size: 2g`, and keep Postgres and any local embedding container strictly on a Docker `internal: true` network (zero host-published DB ports, avoiding both the Docker/UFW bypass and the host's existing `127.0.0.1:5432` listener).
- Enforce **Learner** data isolation via PostgreSQL `FORCE ROW LEVEL SECURITY` (`intercept_app` non-superuser role + `SET LOCAL app.current_learner_id`) combined with scoped Drizzle repositories.
- Because v1 uses a single `app` container plus dedicated `worker` container with Caddy `lb_try_duration 15s`, deploys briefly interrupt active **Tutor** SSE streams (clients reconnect cleanly); upgrade to blue-green (`app-blue`/`app-green`) if concurrent **Learner** load later warrants zero-dropped-SSE cutovers.
