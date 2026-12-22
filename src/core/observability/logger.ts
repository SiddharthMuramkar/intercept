import pino, { type DestinationStream, type Logger } from "pino";

export interface RedactedLoggerOptions {
  readonly level?: string;
  readonly destination?: DestinationStream;
  readonly service?: string;
}

const SENSITIVE_KEY_PATTERN =
  /^(prompt|system_?prompt|messages?|completion|response_?text|content|reasoning(_?content)?|cookie|set-?cookie|authorization|api_?key|x-api-key|access_?token|refresh_?token|id_?token|session_?token|token|password|secret|email|.*_?email|.*api_?key|.*cookie_?password|.*database_?url|.*webhook_?url|.*health_?token|correct_?option|winning_?rationale|distractor_?rationales|distractor_?misconceptions|answer_?key|item_?keys)$/i;

const REDACT_PATHS = [
  "prompt",
  "*.prompt",
  "messages",
  "*.messages",
  "completion",
  "*.completion",
  "content",
  "*.content",
  "reasoningContent",
  "*.reasoningContent",
  "reasoning_content",
  "*.reasoning_content",
  "authorization",
  "*.authorization",
  "req.headers.authorization",
  "cookie",
  "*.cookie",
  "req.headers.cookie",
  "*.set-cookie",
  "apiKey",
  "*.apiKey",
  "LITHOSAI_API_KEY",
  "*.LITHOSAI_API_KEY",
  "PARALLEL_API_KEY",
  "*.PARALLEL_API_KEY",
  "WORKOS_API_KEY",
  "*.WORKOS_API_KEY",
  "WORKOS_COOKIE_PASSWORD",
  "*.WORKOS_COOKIE_PASSWORD",
  "OPS_HEALTH_TOKEN",
  "*.OPS_HEALTH_TOKEN",
  "OPS_ALERT_WEBHOOK_URL",
  "*.OPS_ALERT_WEBHOOK_URL",
  "DATABASE_URL",
  "*.DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  "*.DATABASE_MIGRATION_URL",
  "email",
  "*.email",
  "learnerEmail",
  "*.learnerEmail",
  "correctOption",
  "*.correctOption",
  "winningRationale",
  "*.winningRationale",
  "distractorRationales",
  "*.distractorRationales",
  "distractorMisconceptions",
  "*.distractorMisconceptions",
  "answerKey",
  "*.answerKey",
  "itemKeys",
  "*.itemKeys",
];

const BEARER_PATTERN = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;
const API_KEY_PATTERN = /\b(sk|pk|key)[-_][A-Za-z0-9_-]{8,}\b/gi;
const POSTGRES_CRED_PATTERN = /\b(postgres(?:ql)?:\/\/)[^@\s/]+@/gi;
const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const COOKIE_PAIR_PATTERN = /\b(wos-session|intercept_e2e_session|session|token)=[^;\s]+/gi;

const MAX_SANITIZE_DEPTH = 6;

export function scrubSensitiveString(input: string): string {
  return input
    .replace(BEARER_PATTERN, "Bearer [REDACTED]")
    .replace(POSTGRES_CRED_PATTERN, "$1[REDACTED]@")
    .replace(COOKIE_PAIR_PATTERN, "$1=[REDACTED]")
    .replace(API_KEY_PATTERN, "[REDACTED_KEY]")
    .replace(EMAIL_PATTERN, "[REDACTED_EMAIL]");
}

function sanitizeInternal(value: unknown, depth: number, seen: WeakSet<object>): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return scrubSensitiveString(value);
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "symbol" || typeof value === "function") return undefined;

  if (value instanceof Date) return value.toISOString();

  if (value instanceof Error) {
    return {
      name: value.name,
      message: scrubSensitiveString(value.message),
    };
  }

  if (typeof value !== "object") return String(value);
  if (seen.has(value)) return "[Circular]";
  if (depth >= MAX_SANITIZE_DEPTH) return "[Truncated]";

  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.slice(0, 50).map((item) => sanitizeInternal(item, depth + 1, seen));
    }

    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeInternal(entry, depth + 1, seen);
      }
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

/**
 * Recursively redacts sensitive keys and scrubs embedded secrets/PII from arbitrary log payloads.
 */
export function sanitizeLogValue(value: unknown): unknown {
  return sanitizeInternal(value, 0, new WeakSet<object>());
}

export function createRedactedLogger(options: RedactedLoggerOptions = {}): Logger {
  const pinoOptions: pino.LoggerOptions = {
    level: options.level || "info",
    ...(options.service ? { base: { service: options.service } } : {}),
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]",
    },
    formatters: {
      log(object) {
        return sanitizeLogValue(object) as Record<string, unknown>;
      },
    },
  };

  if (options.destination) {
    return pino(pinoOptions, options.destination);
  }
  return pino(pinoOptions);
}

export interface StructuredLogger {
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
}

export function wrapPinoLogger(logger: Logger): StructuredLogger {
  return {
    info: (msg, fields) => logger.info(fields ?? {}, scrubSensitiveString(msg)),
    warn: (msg, fields) => logger.warn(fields ?? {}, scrubSensitiveString(msg)),
    error: (msg, fields) => logger.error(fields ?? {}, scrubSensitiveString(msg)),
  };
}
