import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../../..");

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

test(".github/workflows/ci.yml defines all mandatory PR CI checks and excludes live-contract-smoke.ts", () => {
  const ci = readRepoFile(".github/workflows/ci.yml");

  // Triggers & security hygiene
  assert.match(ci, /^\s*pull_request:/m, "CI must trigger on pull_request");
  assert.match(ci, /^\s*push:/m, "CI must trigger on push");
  assert.match(
    ci,
    /permissions:\s*\n\s+contents:\s*read/,
    "CI must enforce least-privilege permissions",
  );
  assert.match(ci, /concurrency:/, "CI must configure concurrency cancellation");

  // Toolchain pins
  assert.match(ci, /26\.15\.1/, "CI must pin Node 26.15.1");
  assert.match(ci, /12\.\d+\.\d+/, "CI must pin pnpm 12");
  assert.match(
    ci,
    /pgvector\/pgvector:1\.0\.0-pg18-trixie/,
    "CI must use pgvector/pgvector:1.0.0-pg18-trixie",
  );

  // Mandatory PR checks per Ticket #39
  assert.match(ci, /pnpm lint|biome check/, "CI must run Biome lint");
  assert.match(ci, /pnpm typecheck/, "CI must run TypeScript typecheck");
  assert.match(ci, /pnpm test\b/, "CI must run Vitest real-PG18 test suite");
  assert.match(ci, /pnpm curriculum:verify\b/, "CI must run curriculum:verify");
  assert.match(ci, /pnpm build\b/, "CI must run production Next.js build");
  assert.match(
    ci,
    /run:\s*pnpm build:worker\s*$/m,
    "CI must run pnpm build:worker unconditionally",
  );
  assert.doesNotMatch(
    ci,
    /--if-present\s+build:worker/,
    "build:worker must never be silently skipped with --if-present",
  );
  assert.match(
    ci,
    /run:\s*pnpm curriculum:verify:build\s*$/m,
    "CI must run the post-build leakage scan via pnpm curriculum:verify:build",
  );
  assert.doesNotMatch(
    ci,
    /--if-present\s+curriculum:verify:build/,
    "curriculum:verify:build must never be silently skipped with --if-present",
  );
  assert.match(ci, /pnpm test:e2e|playwright/, "CI must run Playwright E2E suite");
  assert.match(
    ci,
    /verify-ops-contracts|scripts\/ops\/checks/,
    "CI must run ops topology and restore-drill checks",
  );

  // Strict exclusions: live smoke script MUST NOT execute in PR CI
  const activeLines = ci
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");
  assert.doesNotMatch(
    activeLines,
    /live-contract-smoke\.ts/,
    "PR CI must NEVER execute scripts/ops/live-contract-smoke.ts",
  );
  assert.doesNotMatch(
    activeLines,
    /INTERCEPT_RUN_LIVE_SMOKE\s*:\s*["']?1["']?/,
    "PR CI must NEVER enable INTERCEPT_RUN_LIVE_SMOKE",
  );
  assert.doesNotMatch(
    activeLines,
    /NEXT_PUBLIC_WORKOS_REDIRECT_URI/,
    "PR CI must NEVER bake NEXT_PUBLIC_WORKOS_REDIRECT_URI",
  );
});
