import path from "node:path";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { verifyCurriculum } from "@/curriculum/verifier";
import { createDbClient } from "@/db/client";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required for curriculum:sync.");
  }

  const dataset = await loadFullCurriculum();
  const verification = verifyCurriculum(dataset, {
    release: false,
    srcRoot: path.resolve(process.cwd(), "src"),
  });

  if (!verification.ok) {
    console.error("[curriculum:sync] Refusing to sync: curriculum:verify reported errors:");
    for (const issue of verification.issues) {
      console.error(`  [${issue.severity.toUpperCase()}] ${issue.code}: ${issue.message}`);
    }
    process.exit(1);
  }

  const client = createDbClient(connectionString, { max: 2 });
  try {
    const result = await syncCurriculumToDatabase(client.db, dataset);
    console.info(
      "[curriculum:sync] Completed idempotent never-delete sync:",
      JSON.stringify(result),
    );
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error("[curriculum:sync] Fatal error:", error);
  process.exit(1);
});
