import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function getComposeJson(files) {
  const args = ["compose", "--env-file", path.join(ROOT, ".env.example")];
  for (const f of files) {
    args.push("-f", path.join(ROOT, f));
  }
  args.push("config", "--format", "json");
  const stdout = execFileSync("docker", args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(stdout);
}

test("Dockerfile enforces pinned Node 26.15.1-trixie-slim, pnpm 12, standalone + worker, non-root, and zero baked URLs", () => {
  const dockerfile = readRepoFile("Dockerfile");
  const dockerignore = readRepoFile(".dockerignore");

  const activeDockerfile = dockerfile
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");

  assert.match(activeDockerfile, /^FROM node:26\.15\.1-trixie-slim\b/m);
  assert.match(activeDockerfile, /pnpm@12\./, "Dockerfile must install pinned pnpm 12");
  assert.doesNotMatch(
    activeDockerfile,
    /^\s*RUN\s+.*corepack\b/m,
    "Node 26 does not bundle corepack; install pnpm 12 explicitly",
  );
  assert.match(
    activeDockerfile,
    /\.next\/standalone/,
    "Dockerfile must copy Next.js standalone output",
  );
  assert.match(
    activeDockerfile,
    /\.next\/static/,
    "Dockerfile must copy .next/static into standalone bundle",
  );
  assert.match(
    activeDockerfile,
    /dist\/worker/,
    "Dockerfile must include shared worker entrypoint artifact",
  );
  assert.match(
    activeDockerfile,
    /^\s*USER\s+(?!root\b)\S+/m,
    "Dockerfile must switch to a non-root USER",
  );
  assert.match(activeDockerfile, /HOSTNAME=0\.0\.0\.0|HOSTNAME="0\.0\.0\.0"/);
  assert.match(activeDockerfile, /PORT=3000|PORT="3000"/);
  assert.doesNotMatch(
    activeDockerfile,
    /NEXT_PUBLIC_WORKOS_REDIRECT_URI|NEXT_PUBLIC_APP_URL/,
    "Dockerfile must not bake public/redirect URLs at build time",
  );
  assert.match(dockerignore, /^\.env$/m);
  assert.match(dockerignore, /^node_modules$/m);
  assert.match(dockerignore, /^\.next$/m);
});

test("production docker-compose.yml validates and enforces internal-only postgres & tei topology", () => {
  const cfg = getComposeJson(["docker-compose.yml"]);
  const { services, networks } = cfg;

  assert.deepEqual(
    Object.keys(services).sort(),
    ["app", "caddy", "postgres", "tei", "worker"],
    "Production compose must define caddy, app, worker, postgres, tei",
  );

  // Networks: internal must be internal: true; edge must not be internal
  assert.equal(networks.internal?.internal, true, "internal network must set internal: true");
  assert.notEqual(networks.edge?.internal, true, "edge network must allow outbound internet");

  // Caddy
  assert.equal(services.caddy.image, "caddy:2.11-alpine");
  const caddyPorts = (services.caddy.ports ?? []).map((p) => `${p.published}/${p.protocol}`);
  assert.ok(caddyPorts.includes("80/tcp"), "caddy must publish 80/tcp");
  assert.ok(caddyPorts.includes("443/tcp"), "caddy must publish 443/tcp");
  assert.ok(caddyPorts.includes("443/udp"), "caddy must publish 443/udp for HTTP/3");
  assert.deepEqual(Object.keys(services.caddy.networks ?? {}), ["edge"]);

  // Postgres: PG18 + pgvector 1.0.0, /var/lib/postgresql, shm_size 2g, zero host ports, internal only
  assert.equal(services.postgres.image, "pgvector/pgvector:1.0.0-pg18-trixie");
  assert.equal(
    Number(services.postgres.shm_size),
    2147483648,
    "postgres shm_size must be 2g (2147483648 bytes)",
  );
  assert.equal(
    services.postgres.ports,
    undefined,
    "postgres must publish ZERO host ports in production",
  );
  assert.deepEqual(
    Object.keys(services.postgres.networks ?? {}),
    ["internal"],
    "postgres must be attached ONLY to the internal network",
  );
  const pgMounts = (services.postgres.volumes ?? []).map((v) => v.target);
  assert.ok(
    pgMounts.includes("/var/lib/postgresql"),
    "postgres 18 volume MUST mount /var/lib/postgresql",
  );
  assert.ok(
    !pgMounts.includes("/var/lib/postgresql/data"),
    "postgres 18 MUST NOT mount legacy /var/lib/postgresql/data",
  );
  assert.ok(services.postgres.healthcheck, "postgres must define a healthcheck");

  // TEI: cpu-1.10, Qwen3-Embedding-0.6B, zero host ports, internal only
  assert.equal(services.tei.image, "ghcr.io/huggingface/text-embeddings-inference:cpu-1.10");
  assert.equal(services.tei.ports, undefined, "tei must publish ZERO host ports in production");
  assert.deepEqual(
    Object.keys(services.tei.networks ?? {}),
    ["internal"],
    "tei must be attached ONLY to the internal network",
  );
  const teiCmd = Array.isArray(services.tei.command)
    ? services.tei.command.join(" ")
    : String(services.tei.command ?? "");
  assert.match(teiCmd, /Qwen\/Qwen3-Embedding-0\.6B/, "tei must serve Qwen/Qwen3-Embedding-0.6B");
  assert.ok(services.tei.healthcheck, "tei must define a healthcheck");

  // App & Worker share same image, zero host ports, both edge + internal, no baked public URLs
  assert.equal(services.app.ports, undefined, "app must not publish host ports directly");
  assert.equal(services.worker.ports, undefined, "worker must not publish host ports directly");
  assert.ok(services.app.image, "app must declare shared image name");
  assert.equal(
    services.worker.image,
    services.app.image,
    "worker must share the exact same image as app",
  );
  assert.deepEqual(Object.keys(services.app.networks ?? {}).sort(), ["edge", "internal"]);
  assert.deepEqual(Object.keys(services.worker.networks ?? {}).sort(), ["edge", "internal"]);
  assert.equal(services.app.depends_on?.postgres?.condition, "service_healthy");
  assert.equal(services.worker.depends_on?.postgres?.condition, "service_healthy");

  const workerCmd = Array.isArray(services.worker.command)
    ? services.worker.command.join(" ")
    : String(services.worker.command ?? "");
  assert.match(workerCmd, /worker/, "worker service must invoke the worker entrypoint");
  assert.equal(services.app.environment?.NEXT_PUBLIC_WORKOS_REDIRECT_URI, undefined);
  assert.ok(
    services.app.environment?.WORKOS_REDIRECT_URI,
    "app must receive runtime WORKOS_REDIRECT_URI",
  );
  assert.ok(services.app.environment?.APP_URL, "app must receive runtime APP_URL");

  // Log rotation across every service
  for (const [name, svc] of Object.entries(services)) {
    assert.equal(svc.logging?.driver, "json-file", `${name} must use json-file logging`);
    assert.equal(svc.logging?.options?.["max-size"], "10m", `${name} must cap log max-size to 10m`);
    assert.equal(svc.logging?.options?.["max-file"], "3", `${name} must cap log max-file to 3`);
  }
});

test("docker-compose.dev.yml binds postgres strictly to 127.0.0.1:5433 (never host port 5432)", () => {
  const cfg = getComposeJson(["docker-compose.yml", "docker-compose.dev.yml"]);
  const pgPorts = cfg.services.postgres.ports ?? [];
  assert.equal(
    pgPorts.length,
    1,
    "dev override should publish exactly one localhost postgres port",
  );
  assert.equal(pgPorts[0].host_ip, "127.0.0.1");
  assert.equal(String(pgPorts[0].published), "5433");
  assert.equal(Number(pgPorts[0].target), 5432);
});

test("deploy/Caddyfile enforces HTTPS runtime domain, lb_try_duration 15s, sanitized XFF, and omits flush_interval -1", () => {
  const caddyfile = readRepoFile("deploy/Caddyfile");
  const activeLines = caddyfile
    .split("\n")
    .map((line) => line.replace(/#.*$/, "").trim())
    .filter(Boolean);
  const activeText = activeLines.join("\n");

  assert.match(activeText, /\{\$APP_DOMAIN\}/, "Caddyfile must read runtime {$APP_DOMAIN}");
  assert.match(activeText, /\bencode\s+zstd\s+gzip\b/);
  assert.match(activeText, /\breverse_proxy\s+app:3000\b/);
  assert.match(activeText, /\bhealth_uri\s+\/api\/health\b/);
  assert.match(activeText, /\blb_try_duration\s+15s\b/);
  assert.doesNotMatch(
    activeText,
    /\bflush_interval\s+-1\b/,
    "Caddyfile MUST omit flush_interval -1 so browser disconnect cancels upstream SSE",
  );
  assert.doesNotMatch(
    activeText,
    /\btrusted_proxies\b/,
    "Caddyfile must not trust arbitrary proxies by default so X-Forwarded-For is sanitized",
  );
});

test(".env.example documents runtime-only env contract with zero baked NEXT_PUBLIC redirect URLs or live secrets", () => {
  const envExample = readRepoFile(".env.example");

  const requiredKeys = [
    "APP_DOMAIN",
    "APP_URL",
    "POSTGRES_DB",
    "POSTGRES_USER",
    "POSTGRES_PASSWORD",
    "POSTGRES_APP_USER",
    "POSTGRES_APP_PASSWORD",
    "DATABASE_URL",
    "DATABASE_MIGRATION_URL",
    "TEI_URL",
    "WORKOS_API_KEY",
    "WORKOS_CLIENT_ID",
    "WORKOS_REDIRECT_URI",
    "WORKOS_COOKIE_PASSWORD",
    "WORKOS_COOKIE_MAX_AGE",
    "WORKOS_COOKIE_SAMESITE",
    "LITHOSAI_BASE_URL",
    "LITHOSAI_API_KEY",
    "PARALLEL_API_KEY",
    "GLOBAL_DAILY_AI_BUDGET_USD",
    "ADMIN_WORKOS_USER_IDS",
    "OPS_HEALTH_TOKEN",
    "OPS_ALERT_WEBHOOK_URL",
    "ALLOW_E2E_AUTH_SEED",
  ];

  for (const key of requiredKeys) {
    assert.match(envExample, new RegExp(`^${key}=`, "m"), `.env.example must define ${key}`);
  }

  assert.doesNotMatch(
    envExample,
    /^NEXT_PUBLIC_WORKOS_REDIRECT_URI=/m,
    ".env.example must NOT set NEXT_PUBLIC_WORKOS_REDIRECT_URI",
  );
  assert.match(envExample, /^WORKOS_COOKIE_MAX_AGE=2592000$/m);
  assert.match(envExample, /^WORKOS_COOKIE_SAMESITE=lax$/m);
  assert.match(envExample, /^LITHOSAI_BASE_URL=https:\/\/api\.lithosai\.cloud\/v1$/m);
  assert.match(envExample, /^GLOBAL_DAILY_AI_BUDGET_USD=25$/m);
  assert.match(envExample, /^ALLOW_E2E_AUTH_SEED=false$/m);
  assert.doesNotMatch(envExample, /sk_live_[A-Za-z0-9]{12,}/, "Must never commit real live keys");
});
