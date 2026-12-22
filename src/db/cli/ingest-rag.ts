import path from "node:path";
import { RAG_EMBEDDING_MODEL, TEI_INGEST_TIMEOUT_MS } from "@/core/rag/constants";
import { createDbClient } from "@/db/client";
import { ingestAllCuratedRagSources } from "@/lib/rag/ingest-sources";
import { createTeiEmbeddingAdapter } from "@/lib/rag/tei-adapter";

function parseFlagValue(args: readonly string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const skipEmbeddings = args.includes("--skip-embeddings");
  const docsDir = parseFlagValue(args, "--docs-dir") ?? process.env.RAG_CACHED_DOCS_DIR?.trim();
  const examGuideDir =
    parseFlagValue(args, "--exam-guide-dir") ?? process.env.RAG_EXAM_GUIDE_DIR?.trim();
  const verifiedAt = parseFlagValue(args, "--verified-at");

  const connectionString = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
  if (!dryRun && !connectionString) {
    throw new Error("DATABASE_MIGRATION_URL or DATABASE_URL is required for rag:ingest.");
  }

  const teiUrl = process.env.TEI_URL?.trim();
  const teiModel = process.env.TEI_MODEL_ID?.trim() || RAG_EMBEDDING_MODEL;
  const embedder =
    !skipEmbeddings && !dryRun && teiUrl
      ? (() => {
          const adapter = createTeiEmbeddingAdapter({
            baseUrl: teiUrl,
            model: teiModel,
            defaultTimeoutMs: TEI_INGEST_TIMEOUT_MS,
          });
          return async (texts: string[]) => {
            const res = await adapter.embedTexts(texts, "document", {
              timeoutMs: TEI_INGEST_TIMEOUT_MS,
            });
            return res.vectors;
          };
        })()
      : undefined;

  if (!skipEmbeddings && !dryRun && !teiUrl) {
    console.warn(
      "[rag:ingest] TEI_URL is not set — ingesting chunks without embeddings (lexical-only fallback).",
    );
  }

  const client = dryRun ? null : createDbClient(connectionString as string, { max: 2 });

  try {
    const result = await ingestAllCuratedRagSources({
      // Dry-run never touches DB queries.
      db: client ? client.db : (undefined as never),
      repoRoot: path.resolve(process.cwd()),
      cachedDocsDir: docsDir || undefined,
      examGuideDir: examGuideDir || undefined,
      embedder,
      embeddingModel: teiModel,
      verifiedAt,
      dryRun,
    });
    console.info(
      `[rag:ingest] ${dryRun ? "Dry-run" : "Completed"} curated RAG ingestion:`,
      JSON.stringify(result.summaries),
    );
  } finally {
    await client?.close();
  }
}

main().catch((error) => {
  console.error("[rag:ingest] Fatal error:", error);
  process.exit(1);
});
