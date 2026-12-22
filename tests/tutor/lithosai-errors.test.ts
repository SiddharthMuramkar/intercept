import { describe, expect, it } from "vitest";
import {
  computeLithosAiCostMicroUsd,
  LITHOSAI_DEFAULT_MAX_COMPLETION_TOKENS,
  LITHOSAI_FORBIDDEN_PARAMS,
  LITHOSAI_REASONING_EFFORT,
  LITHOSAI_TUTOR_MODEL,
} from "@/core/tutor/constants";
import {
  classifyLithosAiError,
  LithosAiError,
  parseLithosAiErrorPayload,
  parseRetryAfterMs,
} from "@/core/tutor/errors";

describe("LithosAI constants & cost calculation", () => {
  it("uses exact case-sensitive model ID, max effort, and >=16384 output budget", () => {
    expect(LITHOSAI_TUTOR_MODEL).toBe("moonshotai/Kimi-K3.1-Pro-ultra");
    expect(LITHOSAI_REASONING_EFFORT).toBe("max");
    expect(LITHOSAI_DEFAULT_MAX_COMPLETION_TOKENS).toBeGreaterThanOrEqual(16_384);
    expect(LITHOSAI_FORBIDDEN_PARAMS).toContain("temperature");
    expect(LITHOSAI_FORBIDDEN_PARAMS).toContain("promptCacheKey");
    expect(LITHOSAI_FORBIDDEN_PARAMS).toContain("logprobs");
    expect(LITHOSAI_FORBIDDEN_PARAMS).toContain("thinking");
    expect(LITHOSAI_FORBIDDEN_PARAMS).toContain("stop");
  });

  it("computes micro-USD cost without double-counting reasoning_tokens", () => {
    // prompt=10000 (cached=8000, uncached=2000), completion=2000 (incl. 1500 reasoning)
    // uncached: 2000 * 6 = 12000
    // cached:   8000 * 0.3 = 2400
    // output:   2000 * 30 = 60000
    // total:    74400 micro-USD ($0.0744)
    expect(
      computeLithosAiCostMicroUsd({
        promptTokens: 10_000,
        cachedTokens: 8_000,
        completionTokens: 2_000,
      }),
    ).toBe(74_400n);
  });

  it("clamps cachedTokens to promptTokens and rejects negative counts gracefully", () => {
    expect(
      computeLithosAiCostMicroUsd({
        promptTokens: 500,
        cachedTokens: 900,
        completionTokens: -10,
      }),
    ).toBe(150n);
  });
});

describe("LithosAI error parsing across all three wire formats", () => {
  it("parses envelope JSON ErrorResponse (400 unknown_parameter)", () => {
    const parsed = parseLithosAiErrorPayload({
      error: {
        message: "Unknown parameter: 'promptCacheKey'",
        type: "invalid_request_error",
        param: "promptCacheKey",
        code: "unknown_parameter",
      },
    });
    expect(parsed).toEqual({
      message: "Unknown parameter: 'promptCacheKey'",
      type: "invalid_request_error",
      param: "promptCacheKey",
      code: "unknown_parameter",
      wireFormat: "envelope",
    });
  });

  it("parses flat JSON ValidationErrorResponse with numeric code", () => {
    const parsed = parseLithosAiErrorPayload({
      object: "error",
      message: "temperature must be between 0 and 2",
      type: "invalid_request_error",
      param: "temperature",
      code: 40001,
    });
    expect(parsed).toEqual({
      message: "temperature must be between 0 and 2",
      type: "invalid_request_error",
      param: "temperature",
      code: "40001",
      wireFormat: "flat_validation",
    });
  });

  it("parses plain text BadRequest error", () => {
    const parsed = parseLithosAiErrorPayload("inference error: BadRequest - invalid schema");
    expect(parsed).toEqual({
      message: "inference error: BadRequest - invalid schema",
      type: null,
      param: null,
      code: null,
      wireFormat: "plain_text",
    });
  });

  it("classifies 400, 401, 402, 404 as non-retryable and 429/5xx as retryable", () => {
    const err400 = classifyLithosAiError(400, {
      error: { message: "bad param", code: "unsupported_parameter", type: "invalid_request_error" },
    });
    expect(err400).toBeInstanceOf(LithosAiError);
    expect(err400.retryable).toBe(false);
    expect(err400.kind).toBe("bad_request");

    const err401 = classifyLithosAiError(401, {
      error: { message: "unauthorized", type: "invalid_request_error" },
    });
    expect(err401.retryable).toBe(false);
    expect(err401.kind).toBe("unauthorized");

    const err402 = classifyLithosAiError(402, {
      error: { message: "out of credit", code: "insufficient_quota", type: "billing_error" },
    });
    expect(err402.retryable).toBe(false);
    expect(err402.kind).toBe("insufficient_quota");

    const err404 = classifyLithosAiError(404, {
      error: { message: "not found", code: "model_not_found", type: "invalid_request_error" },
    });
    expect(err404.retryable).toBe(false);
    expect(err404.kind).toBe("model_not_found");

    const err429 = classifyLithosAiError(429, {
      error: { message: "rate limited", code: "rate_limit_exceeded", type: "requests" },
    });
    expect(err429.retryable).toBe(true);
    expect(err429.kind).toBe("rate_limit");

    const err429NoRetry = classifyLithosAiError(
      429,
      { error: { message: "rate limited", code: "rate_limit_exceeded", type: "requests" } },
      { "x-should-retry": "false" },
    );
    expect(err429NoRetry.retryable).toBe(false);

    const err503 = classifyLithosAiError(503, "upstream overloaded");
    expect(err503.retryable).toBe(true);
    expect(err503.kind).toBe("upstream_server_error");
  });

  it("parses retry-after-ms before retry-after seconds or HTTP date, ignoring invalid values", () => {
    const now = Date.UTC(2026, 11, 22, 4, 0, 0);
    expect(parseRetryAfterMs({ "retry-after-ms": "1250", "retry-after": "5" }, now)).toBe(1250);
    expect(parseRetryAfterMs({ "retry-after-ms": "-100", "retry-after": "3" }, now)).toBe(3000);
    expect(parseRetryAfterMs({ "retry-after": new Date(now + 4000).toUTCString() }, now)).toBe(
      4000,
    );
    expect(parseRetryAfterMs({ "retry-after-ms": "999999" }, now)).toBeNull();
    expect(parseRetryAfterMs({}, now)).toBeNull();
  });
});
