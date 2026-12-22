import { createRedactedLogger, wrapPinoLogger } from "@/core/observability/logger";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { LITHOSAI_BASE_URL, LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import { createDbClient } from "@/db/client";
import { recordAiCallTelemetry } from "@/db/repositories/observability";
import { evaluateAndDispatchOpsAlerts } from "@/lib/observability/ops-monitor";
import { createJsonAlertWebhookAdapter } from "@/lib/observability/webhook-adapter";
import { getRuntimeTeiEmbeddingAdapter } from "@/lib/rag/runtime";
import { DEFAULT_WORKER_HEARTBEAT_FILE, startMemoryWorker } from "./runtime";

const rootLogger = createRedactedLogger({
  level: process.env.LOG_LEVEL?.trim() || "info",
  service: "intercept-worker",
});

async function main(): Promise<void> {
  const logger = wrapPinoLogger(rootLogger);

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
  const quotaConfig = parseQuotaConfig(process.env);

  const dbClient = createDbClient(databaseUrl, { max: 8 });
  const webhookPort = createJsonAlertWebhookAdapter({ logger });
  const model = createLithosAiAdapter({
    apiKey: lithosApiKey,
    baseUrl: lithosBaseUrl,
    model: extractionModel,
    onCallComplete: async (event) => {
      try {
        await recordAiCallTelemetry(dbClient.db, event);
      } catch (error) {
        logger.warn("Failed to persist worker LithosAI call telemetry", {
          purpose: event.purpose,
          err: error instanceof Error ? error.message : String(error),
        });
      }
      if (event.httpStatus === 401 || event.httpStatus === 402) {
        void evaluateAndDispatchOpsAlerts({
          db: dbClient.db,
          pool: dbClient.pool,
          quotaConfig,
          webhookPort,
          logger,
        }).catch(() => undefined);
      }
    },
  });
  const embeddingPort = getRuntimeTeiEmbeddingAdapter();

  const heartbeatFilePath =
    process.env.WORKER_HEARTBEAT_FILE?.trim() || DEFAULT_WORKER_HEARTBEAT_FILE;

  const worker = await startMemoryWorker({
    databaseUrl,
    db: dbClient.db,
    model,
    embeddingPort,
    clock: new SystemClock(),
    extractionModel,
    quotaConfig,
    heartbeatFilePath,
    logger,
    runAlertSweep: async () => {
      await evaluateAndDispatchOpsAlerts({
        db: dbClient.db,
        pool: dbClient.pool,
        quotaConfig,
        webhookPort,
        logger,
      });
    },
  });

  logger.info("Intercept Learner Memory worker started", {
    schema: "pgboss",
    model: extractionModel,
    teiConfigured: embeddingPort !== null,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Shutting down memory worker gracefully", { signal });
    try {
      await worker.stop();
      await dbClient.close();
      process.exit(0);
    } catch (error) {
      logger.error("Error during graceful worker shutdown", {
        err: error instanceof Error ? error.message : String(error),
      });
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
  rootLogger.error(
    { err: error instanceof Error ? error.message : String(error) },
    "Intercept memory worker failed to start",
  );
  process.exit(1);
});
