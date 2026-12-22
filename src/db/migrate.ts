import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

export interface RunMigrationsOptions {
  connectionString?: string;
  migrationsFolder?: string;
  appRolePassword?: string;
}

export async function runMigrations(options: RunMigrationsOptions = {}): Promise<void> {
  const connectionString =
    options.connectionString ?? process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required to run migrations.");
  }

  const migrationsFolder = options.migrationsFolder ?? path.resolve(process.cwd(), "drizzle");

  const pool = new Pool({ connectionString, max: 2 });
  try {
    const db = drizzle(pool);
    await migrate(db, { migrationsFolder });

    const appRolePassword = options.appRolePassword ?? process.env.INTERCEPT_APP_DB_PASSWORD;
    if (appRolePassword) {
      await pool.query("SELECT set_intercept_app_password($1)", [appRolePassword]);
    }
  } finally {
    await pool.end();
  }
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);

if (isDirectEntry) {
  runMigrations()
    .then(() => {
      console.info("Database migrations completed.");
    })
    .catch((error) => {
      console.error("Database migration failed:", error);
      process.exit(1);
    });
}
