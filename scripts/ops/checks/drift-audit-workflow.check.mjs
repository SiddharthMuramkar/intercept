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

test(".github/workflows/curriculum-drift-audit.yml enforces monthly read-only drift auditing and single-issue upsert", () => {
  const wf = readRepoFile(".github/workflows/curriculum-drift-audit.yml");
  const activeLines = wf
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("#"))
    .join("\n");

  // Monthly schedule + manual trigger
  assert.match(activeLines, /^\s*schedule:/m, "Workflow must define a schedule trigger");
  assert.match(
    activeLines,
    /cron:\s*["']\d+\s+\d+\s+1\s+\*\s+\*["']/,
    "Workflow schedule must run monthly on day 1",
  );
  assert.match(activeLines, /^\s*workflow_dispatch:/m, "Workflow must allow workflow_dispatch");

  // Least-privilege permissions (no contents: write)
  assert.match(
    activeLines,
    /permissions:\s*\n\s+contents:\s*read\s*\n\s+issues:\s*write/,
    "Workflow must request only contents: read and issues: write",
  );
  assert.doesNotMatch(
    activeLines,
    /contents:\s*write/,
    "Drift audit workflow must NEVER request contents: write",
  );

  // Zero automated curriculum edits, commits, pushes, or VPS crawlers
  assert.doesNotMatch(activeLines, /\bgit\s+commit\b/, "Workflow must NEVER commit changes");
  assert.doesNotMatch(activeLines, /\bgit\s+push\b/, "Workflow must NEVER push changes");
  assert.doesNotMatch(activeLines, /\bssh\b|\bscp\b/, "Workflow must NOT crawl/touch the VPS");

  // References the drift audit CLI with react-server condition
  assert.match(
    activeLines,
    /tsx\s+--conditions=react-server\s+scripts\/ops\/curriculum-drift-audit\.ts/,
    "Workflow must execute scripts/ops/curriculum-drift-audit.ts via tsx --conditions=react-server",
  );

  // Single-issue create-or-update pattern (fixed marker/title + label curriculum-drift)
  assert.match(activeLines, /curriculum-drift/, "Workflow must use curriculum-drift label");
  assert.match(
    activeLines,
    /intercept-curriculum-drift-audit/,
    "Workflow must match the fixed drift-audit HTML marker",
  );
  assert.match(activeLines, /\bgh\s+issue\s+edit\b/, "Workflow must update an existing issue");
  assert.match(activeLines, /\bgh\s+issue\s+create\b/, "Workflow must create the issue if absent");

  // Persists baseline ETags via actions/cache for clean-month continuity (no repo writes)
  assert.match(activeLines, /actions\/cache\/restore@v4/, "Workflow must restore cached baseline");
  assert.match(activeLines, /actions\/cache\/save@v4/, "Workflow must save cached baseline");
  assert.match(
    activeLines,
    /key:\s*curriculum-drift-baseline-\$\{\{\s*github\.run_id\s*\}\}/,
    "Workflow cache key must include github.run_id",
  );
  assert.match(
    activeLines,
    /restore-keys:[\s\S]*curriculum-drift-baseline-/,
    "Workflow must use curriculum-drift-baseline- restore-keys prefix",
  );

  // Toolchain pins match repo CI
  assert.match(activeLines, /26\.15\.1/, "Workflow must pin Node 26.15.1");
  assert.match(activeLines, /12\.\d+\.\d+/, "Workflow must pin pnpm 12");
});
