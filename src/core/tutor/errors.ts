import { LITHOSAI_MAX_RETRY_AFTER_MS } from "./constants";

export type LithosAiErrorWireFormat = "envelope" | "flat_validation" | "plain_text" | "unknown";

export type LithosAiErrorKind =
  | "bad_request"
  | "unauthorized"
  | "insufficient_quota"
  | "model_not_found"
  | "rate_limit"
  | "upstream_server_error"
  | "connection_error"
  | "timeout"
  | "aborted"
  | "empty_length_truncation"
  | "invalid_request_config";

export interface ParsedLithosAiError {
  readonly message: string;
  readonly type: string | null;
  readonly param: string | null;
  readonly code: string | null;
  readonly wireFormat: LithosAiErrorWireFormat;
}

export class LithosAiError extends Error {
  readonly kind: LithosAiErrorKind;
  readonly httpStatus: number | null;
  readonly retryable: boolean;
  readonly errorCode: string | null;
  readonly errorType: string | null;
  readonly errorParam: string | null;
  readonly wireFormat: LithosAiErrorWireFormat;
  readonly retryAfterMs: number | null;

  constructor(options: {
    message: string;
    kind: LithosAiErrorKind;
    httpStatus: number | null;
    retryable: boolean;
    errorCode?: string | null;
    errorType?: string | null;
    errorParam?: string | null;
    wireFormat?: LithosAiErrorWireFormat;
    retryAfterMs?: number | null;
    cause?: unknown;
  }) {
    super(options.message, options.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "LithosAiError";
    this.kind = options.kind;
    this.httpStatus = options.httpStatus;
    this.retryable = options.retryable;
    this.errorCode = options.errorCode ?? null;
    this.errorType = options.errorType ?? null;
    this.errorParam = options.errorParam ?? null;
    this.wireFormat = options.wireFormat ?? "unknown";
    this.retryAfterMs = options.retryAfterMs ?? null;
  }
}

function asString(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

/**
 * Parses all three LithosAI error wire formats:
 * 1. Envelope JSON: `{ error: { message, type, param, code } }`
 * 2. Flat validation JSON: `{ object: "error", message, type, param, code: <int> }`
 * 3. Plain text: e.g. `"inference error: BadRequest - ..."`
 */
export function parseLithosAiErrorPayload(payload: unknown): ParsedLithosAiError {
  if (typeof payload === "string") {
    const trimmed = payload.trim();
    if (trimmed.startsWith("{")) {
      try {
        return parseLithosAiErrorPayload(JSON.parse(trimmed));
      } catch {
        // Fall through to plain text.
      }
    }
    return {
      message: trimmed || "LithosAI request failed",
      type: null,
      param: null,
      code: null,
      wireFormat: "plain_text",
    };
  }

  if (isRecord(payload)) {
    if (isRecord(payload.error)) {
      const inner = payload.error;
      return {
        message: asString(inner.message) ?? "LithosAI request failed",
        type: asString(inner.type),
        param: asString(inner.param),
        code: asString(inner.code),
        wireFormat: "envelope",
      };
    }

    if (payload.object === "error" || "message" in payload) {
      return {
        message: asString(payload.message) ?? "LithosAI request failed",
        type: asString(payload.type),
        param: asString(payload.param),
        code: asString(payload.code),
        wireFormat: "flat_validation",
      };
    }
  }

  return {
    message: "LithosAI request failed",
    type: null,
    param: null,
    code: null,
    wireFormat: "unknown",
  };
}

function readHeader(
  headers: Headers | Record<string, string | null | undefined> | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return headers.get(name);
  }
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target && typeof value === "string") {
      return value;
    }
  }
  return null;
}

/**
 * Matches OpenAI SDK / LithosAI retry header precedence:
 * `retry-after-ms` first, then `retry-after` (seconds or HTTP date).
 * Negative, invalid, or >60s values return null so caller falls back to backoff.
 */
export function parseRetryAfterMs(
  headers: Headers | Record<string, string | null | undefined> | undefined,
  nowMs = Date.now(),
): number | null {
  const retryAfterMsRaw = readHeader(headers, "retry-after-ms");
  if (retryAfterMsRaw !== null) {
    const parsed = Number.parseFloat(retryAfterMsRaw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= LITHOSAI_MAX_RETRY_AFTER_MS) {
      return Math.round(parsed);
    }
  }

  const retryAfterRaw = readHeader(headers, "retry-after");
  if (retryAfterRaw !== null) {
    const seconds = Number.parseFloat(retryAfterRaw);
    if (Number.isFinite(seconds) && seconds >= 0) {
      const ms = Math.round(seconds * 1_000);
      return ms <= LITHOSAI_MAX_RETRY_AFTER_MS ? ms : null;
    }
    const targetTime = Date.parse(retryAfterRaw);
    if (Number.isFinite(targetTime)) {
      const delta = targetTime - nowMs;
      if (delta >= 0 && delta <= LITHOSAI_MAX_RETRY_AFTER_MS) {
        return Math.round(delta);
      }
    }
  }

  return null;
}

export function classifyLithosAiError(
  httpStatus: number,
  payload: unknown,
  headers?: Headers | Record<string, string | null | undefined>,
  cause?: unknown,
): LithosAiError {
  const parsed = parseLithosAiErrorPayload(payload);
  const shouldRetryHeader = readHeader(headers, "x-should-retry")?.toLowerCase();
  const retryAfterMs = parseRetryAfterMs(headers);

  let kind: LithosAiErrorKind;
  let defaultRetryable = false;

  if (httpStatus === 400) {
    kind = "bad_request";
  } else if (httpStatus === 401) {
    kind = "unauthorized";
  } else if (httpStatus === 402 || parsed.code === "insufficient_quota") {
    kind = "insufficient_quota";
  } else if (httpStatus === 404) {
    kind = "model_not_found";
  } else if (httpStatus === 429) {
    kind = "rate_limit";
    defaultRetryable = true;
  } else if (httpStatus === 408 || httpStatus === 409 || httpStatus >= 500) {
    kind = "upstream_server_error";
    defaultRetryable = true;
  } else {
    kind = "bad_request";
  }

  const retryable =
    kind === "insufficient_quota" ||
    kind === "bad_request" ||
    kind === "unauthorized" ||
    kind === "model_not_found"
      ? false
      : shouldRetryHeader === "false"
        ? false
        : shouldRetryHeader === "true"
          ? true
          : defaultRetryable;

  return new LithosAiError({
    message: parsed.message,
    kind,
    httpStatus,
    retryable,
    errorCode: parsed.code,
    errorType: parsed.type,
    errorParam: parsed.param,
    wireFormat: parsed.wireFormat,
    retryAfterMs,
    cause,
  });
}
