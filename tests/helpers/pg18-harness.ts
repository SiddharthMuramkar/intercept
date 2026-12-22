import { execFileSync, spawnSync } from "node:child_process";
import { Pool } from "pg";
import { runMigrations } from "@/db/migrate";

export const PG18_IMAGE = "pgvector/pgvector:1.0.0-pg18-trixie";

export interface EphemeralPg18 {
  containerId: string;
  host: string;
  port: number;
  database: string;
  adminUrl: string;
  appUrl: string;
  appRolePassword: string;
  stop: () => Promise<void>;
}

const activeContainerIds = new Set<string>();
let exitHookRegistered = false;

function cleanupContainersSync(): void {
  for (const id of activeContainerIds) {
    try {
      spawnSync("docker", ["rm", "-f", id], { stdio: "ignore" });
    } catch {
      // Best-effort cleanup on process termination
    }
  }
  activeContainerIds.clear();
}

function registerExitCleanup(): void {
  if (exitHookRegistered) {
    return;
  }
  exitHookRegistered = true;
  process.on("exit", cleanupContainersSync);
  process.on("SIGINT", () => {
    cleanupContainersSync();
    process.exit(130);
  });
  process.on("SIGTERM", () => {
    cleanupContainersSync();
    process.exit(143);
  });
}

async function waitForPostgres(adminUrl: string, timeoutMs = 45_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;

  while (Date.now() < deadline) {
    const pool = new Pool({
      connectionString: adminUrl,
      connectionTimeoutMillis: 1_500,
    });
    try {
      await pool.query("SELECT 1");
      await pool.end();
      return;
    } catch (error) {
      lastError = error;
      await pool.end().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }

  throw new Error(
    `Timed out waiting for ephemeral PostgreSQL 18 container after ${timeoutMs}ms: ${String(lastError)}`,
  );
}

/**
 * Starts an ephemeral PostgreSQL 18 + pgvector 1.0.0 Docker container bound to
 * a random free localhost port (127.0.0.1:0:5432), runs Drizzle migrations,
 * and configures the non-superuser `intercept_app` role.
 */
export async function startEphemeralPg18(options?: {
  database?: string;
  skipMigrations?: boolean;
}): Promise<EphemeralPg18> {
  registerExitCleanup();

  const database = options?.database ?? "intercept_test";
  const adminPassword = `pg_admin_${Math.random().toString(36).slice(2, 12)}`;
  const appRolePassword = `pg_app_${Math.random().toString(36).slice(2, 12)}`;

  const containerId = execFileSync(
    "docker",
    [
      "run",
      "-d",
      "--rm",
      "--label",
      "intercept-test=true",
      "-p",
      "127.0.0.1:0:5432",
      "-e",
      `POSTGRES_PASSWORD=${adminPassword}`,
      "-e",
      `POSTGRES_DB=${database}`,
      PG18_IMAGE,
    ],
    { encoding: "utf8" },
  ).trim();

  activeContainerIds.add(containerId);

  const stop = async (): Promise<void> => {
    if (!activeContainerIds.has(containerId)) {
      return;
    }
    activeContainerIds.delete(containerId);
    try {
      execFileSync("docker", ["rm", "-f", containerId], { stdio: "ignore" });
    } catch {
      // Container may already be stopped/removed
    }
  };

  try {
    const portMapping = execFileSync("docker", ["port", containerId, "5432/tcp"], {
      encoding: "utf8",
    })
      .trim()
      .split("\n")[0];

    const match = portMapping?.match(/:(\d+)$/);
    if (!match?.[1]) {
      throw new Error(`Could not determine mapped localhost port from: "${portMapping}"`);
    }
    const port = Number.parseInt(match[1], 10);
    if (!Number.isFinite(port) || port === 5432) {
      throw new Error(`Refusing unexpected port mapping: ${port}`);
    }

    const host = "127.0.0.1";
    const adminUrl = `postgres://postgres:${encodeURIComponent(adminPassword)}@${host}:${port}/${database}`;
    const appUrl = `postgres://intercept_app:${encodeURIComponent(appRolePassword)}@${host}:${port}/${database}`;

    await waitForPostgres(adminUrl);

    if (!options?.skipMigrations) {
      await runMigrations({
        connectionString: adminUrl,
        appRolePassword,
      });
    }

    return {
      containerId,
      host,
      port,
      database,
      adminUrl,
      appUrl,
      appRolePassword,
      stop,
    };
  } catch (error) {
    await stop();
    throw error;
  }
}
