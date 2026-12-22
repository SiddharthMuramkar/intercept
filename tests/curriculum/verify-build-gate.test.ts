import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

// Seam: the `pnpm curriculum:verify:build` script — the exact command CI runs
// after `pnpm build`. Observed only through its exit code and output.
function runBuildGate(scanDir: string) {
  return spawnSync("pnpm", ["curriculum:verify:build", scanDir], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, NODE_ENV: "test" },
  });
}

describe("curriculum:verify:build (post-build artifact scan gate)", () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-build-gate-"));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("passes on a clean client bundle", () => {
    fs.writeFileSync(path.join(dir, "chunk.js"), 'console.log("sanitized stems only");');
    const result = runBuildGate(dir);
    expect(result.status, result.stdout + result.stderr).toBe(0);
  });

  it("fails when a client bundle contains a server-only key marker", () => {
    fs.writeFileSync(path.join(dir, "chunk.js"), 'const x = "distractorMisconceptions";');
    const result = runBuildGate(dir);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("BUILD_ARTIFACT_KEY_LEAK");
  });

  it("fails on a marker in a CSS artifact or the content keys path", () => {
    fs.writeFileSync(path.join(dir, "a.css"), "/* content/curriculum/keys/item.json */");
    const result = runBuildGate(dir);
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("BUILD_ARTIFACT_KEY_LEAK");
  });

  it("fails when the scan directory does not exist (no silent skip)", () => {
    const result = runBuildGate(path.join(dir, "missing"));
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain("BUILD_STATIC_DIR_MISSING");
  });
});
