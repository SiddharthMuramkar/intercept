# Full-Stack Framework, WorkOS AuthKit & Single-VPS Deployment Research

> **Research Date:** December 2026  
> **Ticket:** #8 (`wayfinder:research`) — blocks #13  
> **Target Environment:** Single Ubuntu 24.04 VPS — 8 vCPU, 31 GB RAM, 350 GB SSD, Docker 29.1.3, Node.js v26.15 (Active LTS), pnpm  
> **Hard Constraints:** WorkOS AuthKit **locked**; zero Vercel, zero Neon, zero managed external DB/Redis; rich left-pane interactive React **Widgets**, right-pane lesson + streaming Kimi K3.1 Pro + Parallel search **Tutor** (SSE), full-length timed **Mock Exams**, self-hosted Postgres + pgvector + background jobs, clean automated testing seams.

---

## Executive Summary & Recommended Stack

**Pick Next.js 16.5 (App Router, `output: "standalone"`, React 19.3)** — not by default, but because on December 2026 primary-source facts, the two highest-risk surfaces in Intercept are **(1) locked WorkOS AuthKit behind Caddy on a self-hosted VPS** and **(2) shipping rich interactive React widgets, MDX lessons, and SSE streaming with maximum ecosystem reliability**.

- **Second-best runner-up:** **TanStack Start 1.0 (`@tanstack/react-start@1.169.7`) + Nitro** — architecturally cleaner for a client-first split-pane app (selective SSR, end-to-end typed URL search params, Nitro's native `SIGTERM` hooks), but **Start 1.0 only reached GA on October 13, 2026**, its Hosting docs still warn that `nitro/vite` is *"under active development"*, and WorkOS's **`@workos/authkit-tanstack-react-start` is still pre-1.0 (`0.12.2`)** vs `@workos-inc/authkit-nextjs@4.7.0`.

| Layer | Recommended Choice (Dec 2026) | Version to Pin | Runner-Up / Alternative |
| :--- | :--- | :--- | :--- |
| **Runtime & PM** | Node.js LTS (*Lithium*, EOL Apr 2029) + pnpm | Node `26.15.x`, pnpm `12.x` | — (matches VPS) |
| **Full-Stack Framework** | **Next.js App Router** (`output: "standalone"`, `proxy.ts`, Cache Components) | `next@16.5.x`, `react@19.3.x` | TanStack Start `1.169.x` + Nitro |
| **Authentication (locked)** | **WorkOS AuthKit** (`@workos-inc/authkit-nextjs` + `@workos-inc/node`) | `authkit-nextjs@4.7.x`, `node@12.3.x` | `@workos/authkit-tanstack-react-start@0.12.2` |
| **Database & Vectors** | **PostgreSQL 18 + pgvector** (`pgvector/pgvector:0.8.7-pg18-trixie`) | PG `18.7`, pgvector `0.8.7` | PG `17.12` (legacy `/var/lib/postgresql/data` mount) |
| **ORM & Migrations** | **Drizzle ORM** + `drizzle-kit` (pin `0.45.x` stable; watch `1.0.0-rc.x`) | `drizzle-orm@0.45.4` | Prisma `7.x` (still lacks native pgvector column) |
| **Background Jobs** | **pg-boss** (Postgres-native, zero Redis, separate worker container) | `pg-boss@12.43.x` | Graphile Worker (simpler, fewer queue policies) |
| **Styling & UI Kit** | **Tailwind CSS v4** + **shadcn/ui** (**Base UI** default since Jul 2026) | `tailwindcss@4.3.x`, `@base-ui/react@1.9.x` | shadcn/ui with `-b radix` (`radix-ui@1.9.x`) |
| **Client State Sync** | **Zustand** (per-request `createStore` factory + Context) + URL params | `zustand@5.1.x` | React Context alone (re-render risk on ticks/drags) |
| **Lint & Format** | **Biome** (880 rules, JS plugins, Tailwind sorting, CSS/YAML/MD) | `biome@2.6.x` | ESLint + Prettier (if a Next-specific rule is missing) |
| **Testing** | **Vitest** (unit + DB integration) + **Playwright** (E2E + `storageState`) | `vitest@5.1.x`, `@playwright/test@1.66.x` | — |
| **Reverse Proxy & TLS** | **Caddy** (auto Let's Encrypt, HTTP/2 & HTTP/3, streaming-safe defaults) | `caddy:2.11-alpine` | nginx (needs explicit `proxy_buffering off`) |
| **Backups** | Nightly `pg_dump -Fc` + `pg_dumpall --roles-only` encrypted off-VPS | Built-in PG 18 tools | **pgBackRest** (PG 18 PITR when RPO < 24h matters) |

*(Sources verified inline in sections below.)*

---

## 1. Full-Stack TypeScript Frameworks Head-to-Head (Late 2026)

| Criterion | Next.js `16.5` | TanStack Start `1.0` (`1.169.7`) | React Router `8.5` (Framework) | SvelteKit `3.5` | Astro `7.5` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Maturity / Release (Dec 2026)** | Mature major; `16.5` released [2026-12-02](https://nextjs.org/blog/next-16-5), latest `16.5.1` ([comparison](https://kauscoder.com/2026/12/nextjs-vs-astro-vs-remix/)) | **GA `1.0` on [2026-10-13](https://tanstack.com/blog/tanstack-start-1-0)** (`@tanstack/react-start@1.169.7`, [npm](https://www.npmjs.com/package/@tanstack/react-start)) | Stable v8 (`8.5.5`, 2026-12-16, ESM-only, Node `22.22+`, [CHANGELOG](https://github.com/remix-run/react-router/blob/main/CHANGELOG.md)) | Stable (`@sveltejs/kit@3.5.3`, [releases](https://github.com/sveltejs/kit/releases)) | Stable (`7.0` [2026-06-22](https://astro.build/blog/astro-7), `7.5.0` Dec 2026, Rust compiler + Vite 8) |
| **Core Mental Model** | Server-first (RSC default; `'use client'` opt-in); explicit opt-in caching via [Cache Components](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents) | Client-first / isomorphic; [Selective SSR](https://tanstack.com/start/latest/docs/framework/react/guide/selective-ssr) (`true`, `'data-only'`, `false`) | Routes, loaders & actions; SSR, prerender, or SPA mode ([docs](https://reactrouter.com/how-to/spa)) | Svelte compiler + loaders/actions | Static HTML-first islands ([comparison](https://kauscoder.com/2026/12/nextjs-vs-astro-vs-remix/)) |
| **Self-Hosted Node / Docker** | `output: "standalone"` → `node .next/standalone/server.js` ([self-hosting docs](https://nextjs.org/docs/app/guides/self-hosting)) | Vite + Nitro → `node .output/server/index.mjs`; **caveat:** `nitro/vite` plugin still *"under active development"* ([hosting docs](https://tanstack.com/start/latest/docs/framework/react/guide/hosting)) | Built-in Docker Node template or custom server ([deploying docs](https://reactrouter.com/start/framework/deploying)) | `@sveltejs/adapter-node@6.0.7` standalone Node server ([docs](https://svelte.dev/docs/kit/adapter-node)) | `@astrojs/node` standalone/middleware ([docs](https://docs.astro.build/en/guides/integrations-guide/node)) |
| **Graceful `SIGTERM` Shutdown** | **Pitfall:** standalone `server.js` calls `process.exit(0)` on `SIGTERM` unless `NEXT_MANUAL_SIG_HANDLE=true` or wrapped with custom server | **Strong:** Nitro Node preset handles `SIGINT`/`SIGTERM`, drains requests, exposes `shutdown` & `close` hooks + `NITRO_SHUTDOWN_TIMEOUT` (default `30000` ms) ([Nitro docs](https://nitro.build/)) | Standard Node HTTP server (custom server recommended for explicit drain) | Standard Node HTTP handler | Standard Node HTTP handler |
| **SSE Streaming API** | Web Streams `ReadableStream` in [Route Handlers](https://nextjs.org/docs/app/guides/streaming) (`app/api/*/route.ts`) | Web Streams in [Server Routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes) (`server.handlers.GET/POST`) | Resource routes returning `Response(ReadableStream)` | `+server.ts` returning `Response(ReadableStream)`; note avoid `compression` middleware ([docs](https://svelte.dev/docs/kit/adapter-node)) | API endpoints returning `Response(ReadableStream)` |
| **Type-Safe Routing / Params** | File-based App Router; good route typing, weaker URL search-param parsing than TanStack | **Best-in-class** compile-time route, param, search-schema & loader inference ([overview](https://tanstack.com/start/latest/docs/framework/react/overview)) | Generated `Route.LoaderArgs` & `Route.ComponentProps` ([comparison](https://kauscoder.com/2026/12/nextjs-vs-astro-vs-remix/)) | Generated `$types` | File-based; weak shared SPA route state |
| **WorkOS AuthKit SDK** | **`@workos-inc/authkit-nextjs@4.7.0`** (flagship, Dec 12, 2026, [releases](https://github.com/workos/authkit-nextjs/releases)) | **`@workos/authkit-tanstack-react-start@0.12.2`** (pre-1.0, [CLI docs](https://workos.com/docs/authkit/cli-installer)) | `@workos-inc/authkit-react-router` ([docs](https://workos.com/docs/sdks/authkit-react-router)) | `@workos/authkit-sveltekit` (smaller community) | No first-party Astro AuthKit SDK ([CLI list](https://workos.com/docs/authkit/cli-installer)) |
| **React Widget Ecosystem** | **Best** (default target for shadcn/ui, MDX, visualization/canvas libs) | **Excellent** (pure Vite/React 19) | **Very good** (Vite/React 19) | **Poor fit** — forfeits React widget ecosystem or requires island wrappers | **Poor fit** — islands fight persistent cross-pane Widget↔Tutor state |
| **Split-Pane Coaching Fit** | **Winner (lowest risk)** — RSC shell + `'use client'` workspace + Route Handler SSE | **Runner-up (best DX)** — revisit once `nitro/vite` & WorkOS SDK hit `1.0` | Solid, but eclipsed by TanStack Start (SPA DX) and Next.js (ecosystem) | Disqualified by React widget requirement | Disqualified by stateful SPA & shared cross-pane state |

### Key Next.js 16 Changes That Matter for Self-Hosting
1. **`middleware.ts` → `proxy.ts`:** Next.js 16 deprecates `middleware.ts` and renames it to `proxy.ts` (exported function `proxy`), running strictly on the **Node.js runtime** (Edge runtime is *not* supported in `proxy.ts`) ([upgrade guide](https://nextjs.org/docs/app/guides/upgrading/version-16), [proxy docs](https://nextjs.org/docs/app/api-reference/file-conventions/proxy)). Use the codemod `npx @next/codemod@latest middleware-to-proxy .` if migrating old snippets ([codemods](https://nextjs.org/docs/app/guides/upgrading/codemods)).
2. **Cache Components (`use cache`) replace implicit caching:** Next.js 16 executes dynamic code at request time by default; caching is explicit and opt-in via `cacheComponents: true` (and `partialPrefetching: true` since 16.3, otherwise warnings log) ([cacheComponents docs](https://nextjs.org/docs/app/api-reference/config/next-config-js/cacheComponents), [migration guide](https://nextjs.org/docs/app/guides/migrating-to-cache-components)). It requires the Node.js runtime and forbids `export const runtime = 'nodejs' | 'edge'`. Works self-hosted in Docker out of the box ([self-hosting docs](https://nextjs.org/docs/app/guides/self-hosting)).
3. **Skip Server Actions for SSE & external/API-style mutations:** Server Actions compare `Origin` against `X-Forwarded-Host` (falling back to `Host`) and abort on mismatch behind proxies unless `experimental.serverActions.allowedOrigins` is configured ([self-hosting guide](https://blog.danielepetrollo.com/en/next-js-16-production-self-hosted)). Using **Route Handlers** (`app/api/.../route.ts`) for Tutor SSE streaming, exam autosave, and JSON mutations gives clean HTTP status codes (`401`, `429`), direct `AbortSignal` cancellation, and straightforward Vitest/Playwright testing seams. (Still set `allowedOrigins` if you use Server Actions for `signOut()` or simple forms.)
4. **TanStack Start note if chosen later:** TanStack Start `1.169.0` **removed** the built-in `useSession` helper in favor of explicit cookie adapters (`getCookie`, `setCookie`, `appendResponseHeader('set-cookie', ...)`) ([release notes](https://github.com/TanStack/router/releases/tag/%40tanstack/react-start%401.169.0)). Also note the WorkOS package scope difference: `@workos/authkit-tanstack-react-start` (no `-inc`) vs `@workos-inc/authkit-nextjs` ([CLI installer](https://workos.com/docs/authkit/cli-installer)).
5. **React 19.3 baseline:** React 19.3 (September 2026) stabilized `<ViewTransition>` and Fragment Refs alongside Trusted Types support; React 19.2 added `<Activity>`, `useEffectEvent`, and `cacheSignal` — useful for keeping mounted split-pane tabs/widgets warm without losing local UI state ([Next.js 16](https://nextjs.org/blog/next-16)).

---

## 2. WorkOS AuthKit: Official SDKs, Pricing & Self-Hosted Caddy Gotchas

### Official SDKs & Pricing (Dec 2026)
- **Next.js SDK:** `@workos-inc/authkit-nextjs@4.7.0` (Dec 12, 2026; upgraded `jose` to v6) + peer dependency `@workos-inc/node@12.3.x` (requires Node `22.11+`) ([releases](https://github.com/workos/authkit-nextjs/releases), [Node SDK docs](https://workos.com/docs/sdks/node), [WorkOS Node releases](https://github.com/workos/workos-node/releases)).
  - Notable `workos-node@12.2–12.3` fixes: rejects non-user access tokens in session cookies, fixes `getLogoutUrl()` throwing `invalid_jwt` on expired tokens, and makes `organizationName` optional in TypeScript types.
- **TanStack Start SDK:** `@workos/authkit-tanstack-react-start@0.12.2` ([CLI installer](https://workos.com/docs/authkit/cli-installer), [repo](https://github.com/workos/authkit-tanstack-start)).
- **React Router SDK:** `@workos-inc/authkit-react-router` ([docs](https://workos.com/docs/sdks/authkit-react-router)).
- **Pricing:** AuthKit is **free for the first 1,000,000 monthly active users (MAU)**; each additional 1M MAU is `$2,500/mo`. Staging environments are never billed ([WorkOS AuthKit](https://workos.com/authkit)).
  - **Cost trap — Custom Domains:** WorkOS charges **`$99/mo`** for a custom domain on AuthKit/Admin Portal/emails ([WorkOS pricing](https://workos.com/pricing), [AuthKit FAQ](https://workos.com/authkit)). **Do NOT enable custom domain for MVP** — use the free hosted `*.authkit.app` domain for login UI; users still redirect straight back to your VPS domain (`https://intercept.example.com/callback`).

### Session & Cookie Architecture
- AuthKit seals the session (user object, short-lived JWT access token, long-lived refresh token) into an encrypted HTTP-only cookie named **`wos-session`** (configurable via `WORKOS_COOKIE_NAME`) using **`WORKOS_COOKIE_PASSWORD`** (minimum 32 chars; generate with `openssl rand -base64 32`) ([authkit-nextjs README](https://github.com/workos/authkit-nextjs), [Next.js guide](https://workos.com/blog/how-to-add-authentication-to-a-nextjs-saas-app)).
- **No `WORKOS_API_KEY`?** AuthKit supports PKCE public client (keyless) mode, though Intercept's server-side app should configure `WORKOS_API_KEY` for management APIs / feature flags / defense-in-depth PKCE + confidential client ([Node SDK docs](https://workos.com/docs/sdks/node)).
- **Defaults to audit:**
  - `WORKOS_COOKIE_MAX_AGE`: defaults to `34560000` seconds (**400 days**). Consider lowering (e.g., 30 days = `2592000`) for tighter learner session hygiene.
  - `WORKOS_COOKIE_SAMESITE`: defaults to `'lax'` (keep `'lax'` — `'none'` forces `Secure` and weakens CSRF protection).
  - `WORKOS_COOKIE_DOMAIN`: leave empty for single-domain VPS hosting (only set if sharing sessions across subdomains, with identical `WORKOS_COOKIE_PASSWORD`).
  - `WORKOS_ISSUER`: optionally set expected `iss` claim(s) to enforce issuer validation ([README](https://github.com/workos/authkit-nextjs)).

### Self-Hosted Behind Caddy & Docker Checklist (Gotchas!)
- [ ] **Use `proxy.ts` with `authkitProxy` (NOT `middleware.ts` / `authkitMiddleware`):** In Next.js 16, `authkitMiddleware` is only a deprecated alias; export `authkitProxy(...)` from `proxy.ts` ([WorkOS blog, Dec 16 2026](https://workos.com/blog/how-to-add-authentication-to-a-nextjs-saas-app)).
- [ ] **Avoid baking `NEXT_PUBLIC_WORKOS_REDIRECT_URI` into a single Docker image:** `NEXT_PUBLIC_*` variables are normally inlined at `next build` time. To promote the *exact same* container image from staging to prod, pass runtime env vars explicitly via `authkitProxy({ redirectUri: process.env.WORKOS_REDIRECT_URI })` and `handleAuth({ baseURL: process.env.APP_URL })` ([README](https://github.com/workos/authkit-nextjs)).
- [ ] **Always pass `baseURL` to `handleAuth()` inside Docker:** Containers bind `HOSTNAME=0.0.0.0:3000`. Without `baseURL` (or properly forwarded headers), OAuth callback redirects can leak `http://0.0.0.0:3000` or `localhost` instead of `https://intercept.example.com`.
- [ ] **Verify `X-Forwarded-Proto` & `Secure` cookie behavior:** Caddy automatically sets `X-Forwarded-For`, `X-Forwarded-Proto`, and `X-Forwarded-Host` and **ignores spoofed client values by default** ([Caddy reverse_proxy docs](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)). `authkit-nextjs` sets `Secure` on `wos-session` if *any* of the request URL, the **first value** of `x-forwarded-proto`, callback `baseURL`, or redirect URI is `https://` (`x-forwarded-proto` can only turn `Secure` *on*, never off) ([README](https://github.com/workos/authkit-nextjs)). If Cloudflare ever sits *in front* of Caddy, configure global `trusted_proxies` in Caddyfile so the first value remains `https`.
- [ ] **Register ALL 3 URIs in the WorkOS Dashboard (`Applications → Redirects`):**
  1. **Redirect URI:** exact match `https://<prod-domain>/callback` (HTTPS **required** in production; HTTP allowed only for `localhost` / staging, plus `http://127.0.0.1` for native clients) ([WorkOS OAuth docs](https://workos.com/docs/reference/authkit/authentication/get-authorization-url)).
  2. **Initiate Login URI:** e.g., `https://<prod-domain>/login` (needed for dashboard-initiated login/impersonation).
  3. **Default Sign-out URI:** required for `signOut()` to complete cleanly.
- [ ] **Exclude `/api/health` and DO NOT 302-redirect SSE/API routes:** Blanket `middlewareAuth: { enabled: true }` sends `302` HTML redirects to unauthenticated callers, breaking `fetch`/`EventSource` SSE streaming clients. Exclude `/api/health`, `/_next/static`, `/_next/image`, `favicon.ico`. For `/api/tutor/stream` and other `/api/*` endpoints, either exclude them from redirect enforcement or verify the session inside the Route Handler and return **HTTP `401 Unauthorized`** (test explicitly that `withAuth()` works under your exact `proxy.ts` matcher — if `proxy.ts` skips `/api/*` completely, `withAuth()` may fail due to missing `x-workos-session` header injected by proxy).
- [ ] **Local dev vs prod parity:** Use a WorkOS **Staging** environment for `http://localhost:3000/callback` (unbilled, allows `http://`), and keep separate `WORKOS_CLIENT_ID`, `WORKOS_API_KEY`, and `WORKOS_COOKIE_PASSWORD` per environment. Do **not** share `WORKOS_COOKIE_PASSWORD` between staging and prod.
- [ ] **Next.js Server Actions behind Caddy:** If using Server Actions (e.g., `signOut()` form action), add `experimental.serverActions.allowedOrigins: ['intercept.example.com']` in `next.config.ts` if any proxy layer rewrites `Host` ([blog guide](https://blog.danielepetrollo.com/en/next-js-16-production-self-hosted)).

---

## 3. Data Layer, Vectors & ORM: Drizzle vs Prisma (Late 2026)

| Feature | Drizzle ORM (`0.45.4` stable; `1.0.0-rc.6` RC) | Prisma ORM (`7.x` stable; `8.x` RC) |
| :--- | :--- | :--- |
| **Native `pgvector` schema** | **First-class:** `vector`, `halfvec`, `sparsevec`, `bit` column types + `hnsw` / `ivfflat` indexes with `vector_cosine_ops`, `halfvec_cosine_ops`, `bit_hamming_ops`, etc. ([Drizzle pg extensions](https://orm.drizzle.team/docs/extensions)) | Prisma 7: requires `Unsupported("vector")` + raw SQL migrations. Prisma 8: adds `@prisma/orm-extension-pgvector`, **but status is Release Candidate** ([Prisma extension](http://www.prisma.io/extensions/pgvector)) |
| **Distance helpers & raw RRF SQL** | Built-in `cosineDistance`, `l2Distance`, `l1Distance`, `innerProduct`, `hammingDistance`, `jaccardDistance` + seamless parameterized `sql\`...\`` template for CTEs / Reciprocal Rank Fusion ([Drizzle SQL docs](https://orm.drizzle.team/docs/sql)) | Prisma 7: `$queryRaw` / TypedSQL. Prisma 8: `fns.raw` & `db.raw.sql` ([Prisma raw queries](https://www.prisma.io/docs/orm/reference/raw-queries)) |
| **Extension migration caveat** | `drizzle-kit` does **not** emit `CREATE EXTENSION vector;` automatically — generate one custom migration (`npx drizzle-kit generate --custom`) with `CREATE EXTENSION IF NOT EXISTS vector;` ([guide](https://orm.drizzle.team/docs/guides/vector-similarity-search)) | Prisma 8 extension auto-ships `CREATE EXTENSION IF NOT EXISTS vector`; Prisma 7 needs manual SQL migration |
| **Runtime footprint** | Zero Rust engine; thin TypeScript SQL builder; tiny standalone Docker bundle | Prisma 7 moved off Rust to pure TypeScript ([Prisma 7 announcement](http://prisma.io/blog/announcing-prisma-orm-7-0-0)) |
| **Transactional job enqueue (`pg-boss`)** | First-class `fromDrizzle(tx, sql)` adapter (`pg` & `postgres-js` supported) | Adapter exists, less natural for hybrid SQL + pgvector CTEs |

**Recommendation:** **Drizzle ORM `0.45.4`** + `drizzle-kit` + **`pg` (`node-postgres`)** driver (or `postgres` / `postgres-js`). Stay on `0.45.x` stable rather than `1.0.0-rc.6` (Nov 20, 2026 release notes still carry breaking changes to codecs & migrations — [Drizzle releases](https://orm.drizzle.team/docs/sqlite/latest-releases)). Pin `drizzle-orm` & `drizzle-kit` together and test migrations on every upgrade.

---

## 4. Background Jobs & Async Processing (Zero Redis)

Workload: longitudinal learner **memory extraction** (post-turn LLM calls), **curriculum/doc ingestion + chunking + embedding**, and **spaced-review scheduling** (cron).

| Option | Datastore | Latest (Dec 2026) | Transactional Enqueue w/ App DB | Schedules / DLQ / Policies | Verdict for Intercept |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`pg-boss`** | **PostgreSQL 13+** (zero Redis!) | `12.43.0` ([releases](https://github.com/timgit/pg-boss/releases)) | **Yes** — native `fromDrizzle(tx, sql)` ([pg-boss](https://pgboss.io/)) | Cron + **RRULE** (with tz & `missed: 'once'`), DLQ w/ redrive, `singleton` / `stately` / `key_strict_fifo`, `sendDebounced`, `groupConcurrency` ([comparison](https://postgate.studio/blog/pg-boss-vs-bullmq)) | **Winner.** Zero extra service, atomic outbox semantics, great Node 22.12+ support |
| **Graphile Worker** | PostgreSQL | MIT, active | Manual SQL inside `tx` | Cron + `job_key` dedup + `LISTEN/NOTIFY` + ~25 retries ([docs](https://worker.graphile.org/docs)) | Strong runner-up if you want minimal SQL simplicity |
| **BullMQ 6** | Redis (primary) or PG 13+ (added Jul 2026) | `6.7.x` ([docs](https://docs.bullmq.io/quick-start), [Redis docs](https://redis.io/docs/latest/integrate/bullmq/)) | **No** documented transactional enqueue on PG; PG backend ~4× slower than Redis ([bench](https://fabwaseem.com/blog/postgres-job-queue-pg-boss-vs-bullmq)) | Global N/s rate limiter, multi-lang SDKs | Overkill — avoid adding Redis + `noeviction` ops burden |
| **In-process timers / `setImmediate`** | Process RAM | — | No | **Lost on restart / deploy** | Never use for memory extraction or ingestion |

### Critical `pg-boss 12` Pitfalls & Configuration
1. **Default throughput trap (`5 jobs/s`!):** `pg-boss` defaults to `batchSize: 1` with 2-second polling. In benchmarks (`pg-boss 12.38`), defaults processed only **5 jobs/s** with 10 workers, whereas `batchSize: 50` + `LISTEN/NOTIFY` hit **29,323 jobs/s** with **3.19 ms** p50 pickup latency ([benchmark](https://fabwaseem.com/blog/postgres-job-queue-pg-boss-vs-bullmq)). Always set `notify: true` when creating queues and tune `batchSize` + `localConcurrency` appropriately (for LLM jobs, keep concurrency modest to respect rate limits).
2. **PgBouncer warning:** `LISTEN/NOTIFY` requires a dedicated persistent session connection — connect `pg-boss` **directly** to Postgres 18 (not through a transaction-mode pooler). On a single VPS with 1 app + 1 worker container, you don't need PgBouncer anyway.
3. **Run workers in a dedicated Compose container (`worker`):** Reuse the same built Docker image/repo with a separate entrypoint (e.g., `node dist/worker.js`) so:
   - Heavy embedding/PDF parsing never steals event-loop time from SSE Tutor streams.
   - `SIGTERM` cleanly runs `await boss.stop({ graceful: true, timeout: 25000 })` without fighting Next.js standalone's exit handler.
   - Scheduled jobs (`boss.schedule(...)`) run in **one** deterministic place (remember: `schedule()` uses upsert semantics on `(name, key)` with 1-minute resolution, and checks every 30s — at least one instance must be running).
4. **Separate `pg-boss` schema:** Let `pg-boss` manage its own Postgres schema (`pgboss` default) excluded from `drizzle-kit` schema diffs. Remember `pg-boss` creates tables on first `start()` (run only in the worker container or migration step, never racing across concurrent web replicas).

---

## 5. Styling, UI Primitives, State Sync & Dev Tooling

- **Tailwind CSS v4.3.x** (`4.3.5`, Nov 2026, [releases](https://github.com/tailwindlabs/tailwindcss/releases)): CSS-first `@theme` config, OKLCH tokens, no `@tailwind` directives; targets Chrome 111+ / Safari 16.4+ / Firefox 128+ ([upgrade guide](https://tailwindcss.com/docs/upgrade-guide)).
- **shadcn/ui + Base UI (`@base-ui/react@1.9.x`):** **Major 2026 shift** — since **July 2026**, `npx shadcn init` defaults to **Base UI** instead of Radix (React Aria is also available via `--base aria`). Radix (`radix-ui@1.9.1`, consolidated single package) is *not* deprecated and still receives every component via `-b radix`, so check whether any niche community widget registry you plan to copy assumes Radix APIs before picking ([shadcn Base UI docs](https://ui.shadcn.com/docs/changelog/2026-01-base-ui), [comparison Dec 2026](https://better-design.com/blog/radix-vs-base-ui-vs-shadcn)).
  - Use `sonner` (shadcn deprecated `toast`), `new-york` style, `data-slot` styling hooks, and native React 19 refs (no `forwardRef`).
- **Zustand v5.1.x vs React Context for Widget ↔ Tutor sync:**
  - Use **Zustand v5** created via a **per-request factory (`createStore` from `zustand/vanilla`) injected through React Context** in a `'use client'` workspace provider. This avoids **global singleton leaks across SSR requests** while keeping fine-grained selector subscriptions so exam timers, sliders, canvas drags, and streaming Tutor tokens do **not** re-render the entire split pane.
  - **Rule of thumb:** URL search params hold shareable navigation (`?domain=2&lesson=4&tab=lab`); Server/DB fetch (or TanStack Query) owns persisted server entities; Zustand owns *ephemeral cross-pane workspace state* (current widget telemetry snapshot attached to the next Tutor turn, highlighted rubric concept, active split-pane layout). **Never** hydrate `localStorage` persist state directly during SSR (causes React hydration mismatches) — hydrate exam drafts/progress from the server or inside a post-mount effect.
- **Biome v2.6** ([Oct 2026 release](https://biomejs.dev/blog/biome-v2-6)): Single Rust binary replacing ESLint + Prettier — **880 rules**, JS plugins, formatting for TS/TSX/JSON/CSS/SCSS/YAML/Markdown, and native **Tailwind CSS class sorting + `@shadcn/lint`-inspired rules** (`useTailwindShorthandClasses`, `noTailwindRawColors`). Fast feedback loop for both humans and coding agents.

---

## 6. Single-VPS Docker Compose Topology & Operations

### Architecture Diagram (Mermaid)

```mermaid
flowchart LR
    Internet["Learner Browser (HTTPS :443 / HTTP/3 :443 udp)"]
    WorkOS["WorkOS AuthKit (*.authkit.app / api.workos.com)"]
    AI["LithosAI (Kimi K3.1 Pro) & Parallel Search API"]
    Offsite["Off-VPS Encrypted Backups (S3 / R2 / B2)"]

    subgraph VPS["Ubuntu 24.04 VPS (8 vCPU · 31 GB RAM · 350 GB SSD · UFW: 22, 80, 443 only)"]
        subgraph EdgeNet["Docker network: edge (bridge)"]
            Caddy["caddy:2.11-alpine<br/>Auto Let's Encrypt TLS<br/>X-Forwarded-* · health_uri"]
            AppBlue["app-blue (Next.js 16.5 standalone)<br/>:3000 · SSE Route Handlers"]
            AppGreen["app-green (optional cutover)<br/>:3000 · blue/green swap"]
        end

        subgraph InternalNet["Docker network: internal (internal: true — no internet)"]
            DB["pgvector/pgvector:0.8.7-pg18-trixie<br/>PG 18.7 + pgvector 0.8.7<br/>shm_size: 1gb<br/>vol: /var/lib/postgresql"]
            Embed["embed (optional local BGE/TEI)<br/>CPU/RAM capped"]
        end

        Worker["worker (same image, node dist/worker.js)<br/>pg-boss 12.43 · memory extraction<br/>ingestion · spaced-review cron"]
        Backup["backup cron / sidecar<br/>pg_dump -Fc + roles.sql"]
    end

    Internet -->|"HTTPS / SSE"| Caddy
    Caddy -->|"HTTP (no buffering for SSE)"| AppBlue
    Caddy -.->|"cutover swap"| AppGreen

    AppBlue -->|"pg + Drizzle"| DB
    AppGreen -->|"pg + Drizzle"| DB
    AppBlue -->|"HTTPS"| WorkOS
    AppBlue -->|"SSE / Tool Calls"| AI
    AppBlue -.->|"optional HTTP"| Embed

    Worker -->|"pg-boss LISTEN/NOTIFY"| DB
    Worker -->|"HTTPS"| AI
    Worker -.->|"optional HTTP"| Embed

    Backup -->|"pg_dump"| DB
    Backup -->|"rclone / restic"| Offsite
```

*(Note: `app-blue`/`app-green` and `worker` attach to **both** `edge` (or an egress bridge) and `internal` so they can call WorkOS/LithosAI/Parallel externally while keeping `db` completely isolated on `internal: true` with zero published host ports!)*

### Critical VPS & Docker Compose Gotchas

1. **PG 18 Docker volume path BREAKING CHANGE:** Starting with PostgreSQL 18, the official image stores data in `/var/lib/postgresql/18/docker`. **Mount your volume at `/var/lib/postgresql` — NOT `/var/lib/postgresql/data`**, or `pgvector:0.8.7-pg18-trixie` exits immediately on startup ([Selfhost.dev verification](https://selfhost.dev/blog/pgvector-docker/), [SelfHost Atlas](https://selfhostatlas.com/deploy/deploy-pgvector-on-a-vps)). Also set **`shm_size: 1gb`** so parallel HNSW index builds don't crash on Docker's 64 MB default.
2. **Pin exact image tags:** Use `pgvector/pgvector:0.8.7-pg18-trixie` (or `0.8.7-pg18`), `caddy:2.11-alpine`, and exact node base digest — never `:latest` or floating `:pg18` ([Selfhost.dev](https://selfhost.dev/blog/pgvector-docker/)).
3. **Docker bypasses UFW!** Docker writes rules into the `nat`/iptables chains *before* UFW's `INPUT`/`OUTPUT` chains, so publishing `"5432:5432"` exposes Postgres to the public internet **even with `ufw deny 5432`** ([Docker firewall docs](https://docs.docker.com/engine/network/packet-filtering-firewalls/)).
   - **Fix:** Do **not** publish ports on `db`, `app`, `worker`, or `embed` at all — keep them on internal Docker networks. Only `caddy` publishes `80:80`, `443:443`, and `443:443/udp`. If host loopback debugging is needed, bind `"127.0.0.1:5432:5432"` only. Optionally install [`ufw-docker`](https://github.com/chaifeng/ufw-docker) as defense-in-depth.
4. **Caddy SSE streaming (`flush_interval`) nuance:** Tested on Caddy `v2.11.9` ([TechWeb test, Nov 2026](https://techwebmagazine.com/articles/caddy-flush-interval)) and confirmed by [Caddy's docs](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy):
   - Responses with `Content-Type: text/event-stream` **or** unknown `Content-Length` (chunked Web `ReadableStream`) **already flush immediately by default** — even with `encode gzip` enabled!
   - **Do NOT blindly add `flush_interval -1`**, because Caddy documents a side effect: *low-latency mode does **not** cancel the backend request when the client disconnects early* — which would keep draining Kimi K3.1 Pro tokens after a learner closes the tab! Only use `flush_interval -1` if you specifically stream a slow response that declares `Content-Length`.
   - Always send `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache, no-transform`, and `X-Accel-Buffering: no` (defensive if another proxy/CDN is ever placed ahead of Caddy) — and **omit** `Content-Length`.
5. **Zero-downtime deploys on a single VPS:**
   - Because Next.js standalone `server.js` exits immediately on `SIGTERM` unless overridden, a naive `docker compose up -d` drops active SSE Tutor streams and returns brief `502`s.
   - **Recommended pattern (with 31 GB RAM headroom):** Lightweight **blue-green swap** script: start `app-green`, wait for `GET /api/health` returning `200`, switch Caddy upstream via `caddy reload` (graceful connection handoff) or Caddy Admin API, wait 30–60s drain for in-flight SSE Tutor turns, then stop `app-blue`.
   - **Simpler fallback (MVP):** Single `app` container + Caddy `lb_try_duration 15s`, `lb_try_interval 250ms`, `health_uri /api/health` buffers new HTTP requests during a fast restart (note: still cuts active SSE streams, so make the client auto-reconnect or upgrade to blue-green before real learners arrive).
6. **Healthchecks & startup order:** Use `healthcheck` (`pg_isready -h 127.0.0.1 -U postgres -d intercept` for `db`; `curl -f` or Node fetch to `/api/health` for `app`) + `depends_on: { db: { condition: service_healthy, restart: true } }` ([Docker Compose startup docs](https://docs.docker.com/compose/how-tos/startup-order/), [workload spec](https://docs.docker.com/reference/compose-file/workload-spec)).
7. **Docker log rotation:** Set `json-file` limits both globally in `/etc/docker/daemon.json` (`"max-size": "10m"`, `"max-file": "3"`) and in Compose `logging:` so verbose logs never fill the 350 GB SSD.
8. **Resource limits (starting budget for 8 vCPU / 31 GB RAM):**
   - `db` (PG 18 + pgvector): `memory: 10g`, `shm_size: 1gb`, `cpus: 4` (tune `shared_buffers=2GB`, `effective_cache_size=6GB`, `work_mem=32MB`, `maintenance_work_mem=1GB`).
   - `app-blue` (and transient `app-green`): `memory: 3g`, `cpus: 2` each.
   - `worker` (`pg-boss`): `memory: 2g`, `cpus: 1.5`.
   - `embed` (if self-hosted locally): `memory: 6g`, `cpus: 2`.
   - `caddy`: `memory: 512m`, `cpus: 1`.
   - Leave ~6–8 GB RAM unallocated for OS page cache, `pg_dump`/HNSW rebuild spikes, and container build headroom.
9. **Backups & restore verification:**
   - **Day 1 (simple, reliable, cross-version portable):** Nightly systemd timer / cron running `pg_dump -U postgres -Fc intercept` + `pg_dumpall -U postgres --roles-only` (`chmod 600`), encrypted and pushed **off-VPS** (S3/R2/B2 via `restic` or `rclone`). Remember: logical dumps do **not** include roles, and **HNSW indexes rebuild on restore** (expect restores to take several minutes — in benchmarks, 500k rows dumped in ~9m / 3.3 GB and restored in ~6m) ([PG 18 pg_dump docs](https://www.postgresql.org/docs/18/app-pgdump.html), [PG 18 backup docs](https://www.postgresql.org/docs/18/backup-dump.html), [Selfhost.dev](https://selfhost.dev/blog/pgvector-docker/)).
   - **Scale-up trigger:** Add **pgBackRest** (supports PG 18, parallel `zstd`, incremental backups + continuous WAL archiving to S3 for point-in-time recovery) once learner volume or RPO < 24h justifies maintaining a stanza + WAL archive.
   - **Docker volume ≠ backup:** `docker compose down -v` wipes it. Run a quarterly automated restore test into a disposable PG 18 container verifying `SELECT count(*)` and vector query correctness.

### Minimal Caddyfile Sketch

```caddyfile
{
    # Uncomment and list CIDR ranges ONLY if Cloudflare/another LB sits in front of Caddy:
    # servers { trusted_proxies static <cidrs> }
}

intercept.example.com {
    encode zstd gzip

    reverse_proxy app-blue:3000 {
        health_uri /api/health
        health_interval 10s
        lb_try_duration 15s
        lb_try_interval 250ms
        # Standard SSE (text/event-stream) flushes immediately without flush_interval -1!
        # Do NOT add flush_interval -1 unless you need it for Content-Length streams,
        # because it prevents canceling backend LLM calls on client disconnect.
    }
}
```

### Multi-Stage Dockerfile Essentials (Next.js 16.5 Standalone)
- Copy `public` → `.next/standalone/public` and `.next/static` → `.next/standalone/.next/static` (Next.js standalone does **not** copy these automatically) ([self-hosting guide](https://blog.danielepetrollo.com/en/next-js-16-production-self-hosted)).
- Set `ENV HOSTNAME=0.0.0.0 PORT=3000`, run as a **non-root user** with writable `.next/cache` (for ISR/`next/image` cache).
- Pass **only** public values through `NEXT_PUBLIC_*`; keep `WORKOS_API_KEY`, `WORKOS_COOKIE_PASSWORD`, `WORKOS_REDIRECT_URI`, `DATABASE_URL`, LithosAI & Parallel keys strictly runtime-only so **one image runs across dev/staging/prod**.
- Restrict `images.remotePatterns`, set `maximumDiskCacheSize`, keep `dangerouslyAllowLocalIP` and `dangerouslyAllowSVG` off unless strictly required.

---

## 7. Clean Automated Testing Seams

Keep framework glue thin and push domain logic into pure TypeScript modules (`src/domain/*` or `src/server/*`) that have zero Next.js imports:

| Layer | Tool | Seam / Strategy | What It Catches |
| :--- | :--- | :--- | :--- |
| **Pure domain logic** | **Vitest `5.1`** | Zero mocks; pure functions for exam timer/scoring, rubric evaluation, widget state reducers, RRF fusion math, chunking, prompt assembly | Regressions in scoring, spaced-review intervals, prompt formatting, Zustand store transitions |
| **LLM / Search / Auth adapters** | **Vitest `5.1`** | Dependency-injected port interfaces (`TutorModelPort`, `SearchPort`, `EmbeddingPort`) with deterministic fake/recorded SSE streams | Streaming chunk framing, abort propagation on client disconnect, tool-call retry/timeout logic, rate limits |
| **Postgres + pgvector + `pg-boss`** | **Vitest `5.1`** | Isolated test database running real `pgvector/pgvector:0.8.7-pg18-trixie` (ephemeral schema per worker or CI service container) | Broken HNSW/TSVector hybrid SQL, `drizzle-kit` migration drift, `fromDrizzle(tx, sql)` rollback atomicity, DLQ behavior |
| **Interactive Widgets** | **Vitest** (logic/hooks) + **Playwright `1.66`** (real browser) | Test canvas/DOM/keyboard interactions & accessibility snapshots in real Chromium | Hydration mismatches, focus traps, Base UI keyboard nav, Widget↔Tutor context handoff |
| **Full-Stack E2E (incl. SSE & Auth)** | **Playwright `1.66`** | Setup project saves authenticated cookies to `playwright/.auth/user.json` via `storageState` (one account per parallel worker to avoid DB races); mock LLM/Search upstream via fake local HTTP server or route intercept | Full split-pane flows, `401` on unauthenticated SSE routes (not `302` HTML!), WorkOS cookie flags, timed Mock Exam reload persistence, Caddy-like header forwarding (`X-Forwarded-Proto`) |

**AuthKit E2E seam note:** Never hammer live WorkOS hosted login UI (CAPTCHAs/rate limits/flakiness) in CI. Keep a **strictly build-time & env-gated test-auth helper** (e.g., disabled whenever `NODE_ENV === 'production' && !process.env.ALLOW_E2E_AUTH_SEED`) that mints a valid `wos-session` cookie encrypted with the test `WORKOS_COOKIE_PASSWORD` directly into Playwright's `storageState`, while reserving one manual/nightly smoke check against WorkOS Staging to verify real OAuth callback wiring.

---

## 8. Unresolved Questions for Decision Ticket #13

1. **Curriculum content format:** Code-first TS/MDX (versioned in Git, compiled with Next.js) vs DB-seeded markdown/JSONB (editable without redeploy, directly indexed into pgvector)?
2. **Exact blue-green vs single-container deploy:** Commit to blue-green Caddy swap from day 1, or start with `lb_try_duration 15s` and add blue-green before public launch?
3. **Self-hosted embeddings container:** Include local embedding container (`embed` on VPS CPU/RAM) vs API embeddings? *(See ticket #7 research.)*
4. **`pg` vs `postgres-js` driver:** Standardize one driver across Drizzle and `pg-boss` `fromDrizzle(tx, sql)` (recommended: `pg` for maximum ecosystem/pg-boss compatibility).
5. **Base UI vs Radix:** Confirm whether any planned third-party interactive widget library requires Radix (`-b radix`), or adopt shadcn/ui's July 2026 Base UI default.
