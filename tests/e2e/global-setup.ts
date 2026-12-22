import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import net from "node:net";
import path from "node:path";
import { createDbClient } from "@/db/client";
import { startEphemeralPg18 } from "../helpers/pg18-harness";
import { seedMockFixtureMetadata } from "../helpers/seed-mock-fixture";
import { startLithosAiStub } from "./helpers/lithosai-stub";

export const E2E_COOKIE_PASSWORD = "intercept_e2e_cookie_password_at_least_32_chars_ok";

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
  execFileSync("pnpm", ["curriculum:sync"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      DATABASE_MIGRATION_URL: pg.adminUrl,
      DATABASE_URL: pg.appUrl,
    },
    stdio: "inherit",
  });
  const adminClient = createDbClient(pg.adminUrl);
  try {
    await seedMockFixtureMetadata(adminClient.db);
  } finally {
    await adminClient.pool.end();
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
    await lithosStub.close();
    await pg.stop();
    throw new Error(
      `Failed to boot E2E Next.js dev server: ${String(error)}\nSTDERR:\n${stderrLog}`,
    );
  }

  process.env.PLAYWRIGHT_BASE_URL = baseUrl;
  process.env.E2E_APP_DATABASE_URL = pg.appUrl;
  process.env.E2E_ADMIN_DATABASE_URL = pg.adminUrl;
  process.env.E2E_LITHOSAI_STUB_URL = lithosStub.debugBaseUrl;

  return async () => {
    await stopChildProcess(serverProcess);
    await lithosStub.close();
    await pg.stop();
  };
}
