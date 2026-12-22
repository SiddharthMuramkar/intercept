import "server-only";

import type { Logger } from "pino";
import {
  createRedactedLogger,
  type StructuredLogger,
  wrapPinoLogger,
} from "@/core/observability/logger";

let cachedLogger: { level: string; pino: Logger; wrapped: StructuredLogger } | null = null;

export function getRuntimePinoLogger(): Logger {
  const level = process.env.LOG_LEVEL?.trim() || "info";
  if (cachedLogger && cachedLogger.level === level) {
    return cachedLogger.pino;
  }
  const pino = createRedactedLogger({ level, service: "intercept-app" });
  cachedLogger = { level, pino, wrapped: wrapPinoLogger(pino) };
  return pino;
}

export function getRuntimeLogger(): StructuredLogger {
  getRuntimePinoLogger();
  if (!cachedLogger) {
    const pino = createRedactedLogger({ level: "info", service: "intercept-app" });
    cachedLogger = { level: "info", pino, wrapped: wrapPinoLogger(pino) };
  }
  return cachedLogger.wrapped;
}
