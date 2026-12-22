import pino from "pino";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { LITHOSAI_BASE_URL, LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import { createDbClient } from "@/db/client";
import { getRuntimeTeiEmbeddingAdapter } from "@/lib/rag/runtime";
import { startMemoryWorker } from "./runtime";

async function main(): Promise<void> {
  const logger = pino({
    level: process.env.LOG_LEVEL ?? "info",
    redact: {
      paths: [
        "req.headers.authorization",
        "*.apiKey",
        "*.LITHOSAI_API_KEY",
        "*.DATABASE_URL",
        "*.reasoningContent",
        "*.reasoning_content",
      ],
      censor: "[REDACTED]",
    },
  });

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required for the Intercept memory worker.");
  }

  const lithosApiKey = process.env.LITHOSAI_API_KEY?.trim();
  if (!lithosApiKey) {
    throw new Error("LITHOSAI_API_KEY is required for the Intercept memory worker.");
  }

  const extractionModel = process.env.LITHOSAI_MODEL?.trim() || LITHOSAI_TUTOR_MODEL;
  const lithosBaseUrl = process.env.LITHOSAI_BASE_URL?.trim() || LITHOSAI_BASE_URL;

  const dbClient = createDbClient(databaseUrl, { max: 8 });
  const model = createLithosAiAdapter({
    apiKey: lithosApiKey,
    baseUrl: lithosBaseUrl,
    model: extractionModel,
  });
  const embeddingPort = getRuntimeTeiEmbeddingAdapter();

  const worker = await startMemoryWorker({
    databaseUrl,
    db: dbClient.db,
    model,
    embeddingPort,
    clock: new SystemClock(),
    extractionModel,
    quotaConfig: parseQuotaConfig(process.env),
    logger: {
      info: (msg, fields) => logger.info(fields ?? {}, msg),
      warn: (msg, fields) => logger.warn(fields ?? {}, msg),
      error: (msg, fields) => logger.error(fields ?? {}, msg),
    },
  });

  logger.info(
    {
      schema: "pgboss",
      model: extractionModel,
      teiConfigured: embeddingPort !== null,
    },
    "Intercept Learner Memory worker started",
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down memory worker gracefully");
    try {
      await worker.stop();
      await dbClient.close();
      process.exit(0);
    } catch (error) {
      logger.error(
        { err: error instanceof Error ? error.message : String(error) },
        "Error during graceful worker shutdown",
      );
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => {
    void shutdown("SIGTERM");
  });
  process.on("SIGINT", () => {
    void shutdown("SIGINT");
  });
}

main().catch((error) => {
  console.error("Intercept memory worker failed to start:", error);
  process.exit(1);
});
