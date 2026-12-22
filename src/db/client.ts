import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

export type AppDb = NodePgDatabase<typeof schema>;

export interface DbClient {
  pool: Pool;
  db: AppDb;
  close: () => Promise<void>;
}

export function createDbClient(connectionString: string, config?: Partial<PoolConfig>): DbClient {
  const isServerless = process.env.VERCEL === "1";
  const pool = new Pool({
    connectionString,
    max: config?.max ?? (isServerless ? 5 : 10),
    idleTimeoutMillis: config?.idleTimeoutMillis ?? (isServerless ? 10_000 : 30_000),
    connectionTimeoutMillis: config?.connectionTimeoutMillis ?? (isServerless ? 10_000 : 5_000),
    ...config,
  });
  const db = drizzle(pool, { schema });

  return {
    pool,
    db,
    close: async () => {
      await pool.end();
    },
  };
}

let cachedClient: { url: string; client: DbClient } | null = null;

export function getRuntimeDbClient(): DbClient {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL environment variable is required.");
  }

  if (cachedClient && cachedClient.url === url) {
    return cachedClient.client;
  }

  const client = createDbClient(url);
  cachedClient = { url, client };
  return client;
}

export function getDb(): AppDb {
  return getRuntimeDbClient().db;
}

export function getPool(): Pool {
  return getRuntimeDbClient().pool;
}

export async function closeRuntimeDbClient(): Promise<void> {
  if (!cachedClient) {
    return;
  }
  const current = cachedClient.client;
  cachedClient = null;
  await current.close();
}
