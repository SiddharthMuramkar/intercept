import { type ChildProcess, execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { MOCK_EXAM_ITEM_COUNT } from "@/core/mock-exam";
import { loadPublicCurriculum } from "@/curriculum/loader";
import { createDbClient } from "@/db/client";
import { startEphemeralPg18 } from "../helpers/pg18-harness";
import { seedMockFixtureMetadata } from "../helpers/seed-mock-fixture";
import { startAlertWebhookStub } from "./helpers/alert-webhook-stub";
import { startLithosAiStub } from "./helpers/lithosai-stub";
import { startParallelStub, startTeiStub } from "./helpers/rag-stubs";

const execFileAsync = promisify(execFile);

export const E2E_COOKIE_PASSWORD = "intercept_e2e_cookie_password_at_least_32_chars_ok";
export const E2E_OPS_HEALTH_TOKEN = "intercept_e2e_ops_health_token_32chars_ok";

export async function getFreeLocalhostPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Could not bind ephemeral localhost port")));
        return;
      }
      const { port } = address;
      server.close(() => resolve(port));
    });
  });
}

export async function waitForHttpHealth(
  url: string,
  child: ChildProcess,
  timeoutMs = 60_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Next.js server exited prematurely with code ${child.exitCode}`);
    }
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
      lastError = new Error(`HTTP ${res.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  throw new Error(`Timed out waiting for ${url}: ${String(lastError)}`);
}

async function stopChildProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null) {
    return;
  }
  child.kill("SIGTERM");
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) {
        child.kill("SIGKILL");
      }
      resolve();
    }, 5_000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

export default async function globalSetup() {
  const pg = await startEphemeralPg18({ database: "intercept_e2e" });
  const lithosStub = await startLithosAiStub();
  const teiStub = await startTeiStub();
  const parallelStub = await startParallelStub();
  const alertWebhookStub = await startAlertWebhookStub();

  // Temp external cached docs fixture (strictly outside Git; cleaned up in teardown).
  const tmpCachedDocsDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-e2e-cached-docs-"));
  fs.writeFileSync(
    path.join(tmpCachedDocsDir, "hooks.md"),
    [
      "# Claude Code Hooks Reference",
      "",
      "Configure `PreToolUse` hooks to validate arguments deterministically before tool execution. Exit code `2` blocks the call.",
      "",
      "## Headless Flags",
      "",
      "Use `claude -p --max-budget-usd 5.00 --max-turns 8` for bounded CI pipelines.",
    ].join("\n"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(tmpCachedDocsDir, "manifest.json"),
    JSON.stringify({
      docVersion: "2026-12",
      verifiedAt: "2026-12-21",
      license: "Anthropic Official Docs (VPS-only cache)",
      attribution: "Anthropic Official Documentation",
      files: {
        "hooks.md": {
          title: "Claude Code Hooks Reference",
          url: "https://code.claude.com/docs/en/hooks",
          examDomain: 3,
          taskStatement: "3.3",
        },
      },
    }),
    "utf8",
  );

  execFileSync("pnpm", ["curriculum:sync"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_MIGRATION_URL: pg.adminUrl,
      DATABASE_URL: pg.appUrl,
    },
    stdio: "inherit",
  });
  const pub = await loadPublicCurriculum();
  const verifiedMockCount = pub.items.filter(
    (item) => item.pool === "mock" && item.status === "verified",
  ).length;
  if (verifiedMockCount < MOCK_EXAM_ITEM_COUNT * 2) {
    const adminClient = createDbClient(pg.adminUrl);
    try {
      await seedMockFixtureMetadata(adminClient.db);
    } finally {
      await adminClient.pool.end();
    }
  }
  try {
    const ragIngestResult = await execFileAsync(
      "pnpm",
      ["rag:ingest", "--docs-dir", tmpCachedDocsDir, "--verified-at", "2026-12-21"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          DATABASE_MIGRATION_URL: pg.adminUrl,
          DATABASE_URL: pg.appUrl,
          TEI_URL: teiStub.baseUrl,
          TEI_MODEL_ID: "Qwen/Qwen3-Embedding-0.6B",
        },
      },
    );
    if (ragIngestResult.stdout) {
      process.stdout.write(ragIngestResult.stdout);
    }
    if (ragIngestResult.stderr) {
      process.stderr.write(ragIngestResult.stderr);
    }
  } catch (error) {
    await alertWebhookStub.close();
    await parallelStub.close();
    await teiStub.close();
    await lithosStub.close();
    fs.rmSync(tmpCachedDocsDir, { recursive: true, force: true });
    await pg.stop();
    throw error;
  }
  const appPort = await getFreeLocalhostPort();
  const baseUrl = `http://127.0.0.1:${appPort}`;

  const nextBin = path.resolve(process.cwd(), "node_modules/.bin/next");
  const serverEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    ALLOW_E2E_AUTH_SEED: "true",
    DATABASE_URL: pg.appUrl,
    DATABASE_MIGRATION_URL: pg.adminUrl,
    APP_URL: baseUrl,
    WORKOS_REDIRECT_URI: `${baseUrl}/callback`,
    WORKOS_CLIENT_ID: "client_e2e_intercept_test",
    WORKOS_API_KEY: "sk_test_e2e_intercept_placeholder",
    WORKOS_COOKIE_PASSWORD: E2E_COOKIE_PASSWORD,
    WORKOS_COOKIE_MAX_AGE: "2592000",
    WORKOS_COOKIE_SAMESITE: "lax",
    LITHOSAI_BASE_URL: lithosStub.baseUrl,
    LITHOSAI_API_KEY: "sk-e2e-deterministic-stub",
    LITHOSAI_MODEL: "moonshotai/Kimi-K3.1-Pro-ultra",
    TEI_URL: teiStub.baseUrl,
    TEI_MODEL_ID: "Qwen/Qwen3-Embedding-0.6B",
    PARALLEL_API_KEY: "parallel-e2e-deterministic-stub",
    PARALLEL_BASE_URL: parallelStub.baseUrl,
    ADMIN_WORKOS_USER_IDS: "user_e2e_operator",
    OPS_HEALTH_TOKEN: E2E_OPS_HEALTH_TOKEN,
    OPS_ALERT_WEBHOOK_URL: alertWebhookStub.webhookUrl,
    NEXT_TELEMETRY_DISABLED: "1",
  };

  const serverProcess = spawn(nextBin, ["dev", "-H", "127.0.0.1", "-p", String(appPort)], {
    cwd: process.cwd(),
    env: serverEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stderrLog = "";
  serverProcess.stderr?.on("data", (chunk: Buffer) => {
    stderrLog += chunk.toString("utf8");
  });

  try {
    await waitForHttpHealth(`${baseUrl}/api/health`, serverProcess, 60_000);
  } catch (error) {
    await stopChildProcess(serverProcess);
    await alertWebhookStub.close();
    await parallelStub.close();
    await teiStub.close();
    await lithosStub.close();
    fs.rmSync(tmpCachedDocsDir, { recursive: true, force: true });
    await pg.stop();
    throw new Error(
      `Failed to boot E2E Next.js dev server: ${String(error)}\nSTDERR:\n${stderrLog}`,
    );
  }

  process.env.PLAYWRIGHT_BASE_URL = baseUrl;
  process.env.E2E_APP_DATABASE_URL = pg.appUrl;
  process.env.E2E_ADMIN_DATABASE_URL = pg.adminUrl;
  process.env.E2E_LITHOSAI_STUB_URL = lithosStub.debugBaseUrl;
  process.env.E2E_TEI_STUB_URL = teiStub.debugBaseUrl;
  process.env.E2E_PARALLEL_STUB_URL = parallelStub.debugBaseUrl;
  process.env.E2E_ALERT_WEBHOOK_STUB_URL = alertWebhookStub.debugBaseUrl;
  process.env.E2E_OPS_HEALTH_TOKEN = E2E_OPS_HEALTH_TOKEN;

  return async () => {
    await stopChildProcess(serverProcess);
    await alertWebhookStub.close();
    await parallelStub.close();
    await teiStub.close();
    await lithosStub.close();
    fs.rmSync(tmpCachedDocsDir, { recursive: true, force: true });
    await pg.stop();
  };
}
