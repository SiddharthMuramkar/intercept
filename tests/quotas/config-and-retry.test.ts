import { describe, expect, it } from "vitest";
import { buildQuotaErrorBanner, buildStatusBannerFromGlobalAi } from "@/core/quotas/banner-model";
import {
  computeGlobalBudgetState,
  DEFAULT_GLOBAL_DAILY_AI_BUDGET_USD,
  DEFAULT_LEARNER_EXTRACTION_DAILY_LIMIT,
  DEFAULT_LEARNER_PARALLEL_DAILY_LIMIT,
  DEFAULT_LEARNER_TUTOR_BURST_LIMIT_5M,
  DEFAULT_LEARNER_TUTOR_DAILY_LIMIT,
  DEFAULT_STREAM_HEARTBEAT_SECONDS,
  DEFAULT_STREAM_LEASE_TTL_SECONDS,
  DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES,
  DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE,
  formatUtcDate,
  isOperatorWorkosUserId,
  nextUtcMidnightIso,
  parseQuotaConfig,
  secondsUntilNextUtcMidnight,
  usdToMicroUsd,
} from "@/core/quotas/config";
import { LITHOSAI_RETRY_WAIT_CAP_MS } from "@/core/tutor/constants";
import { classifyLithosAiError, LithosAiError } from "@/core/tutor/errors";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";

describe("quota config & global budget math", () => {
  it("loads spec defaults when env vars are unset or blank", () => {
    const cfg = parseQuotaConfig({});
    expect(cfg.globalDailyAiBudgetUsd).toBe(DEFAULT_GLOBAL_DAILY_AI_BUDGET_USD);
    expect(cfg.globalDailyAiBudgetUsd).toBe(25);
    expect(cfg.tutorBurstLimit5m).toBe(DEFAULT_LEARNER_TUTOR_BURST_LIMIT_5M);
    expect(cfg.tutorBurstLimit5m).toBe(8);
    expect(cfg.tutorDailyLimit).toBe(DEFAULT_LEARNER_TUTOR_DAILY_LIMIT);
    expect(cfg.tutorDailyLimit).toBe(120);
    expect(cfg.parallelDailyLimit).toBe(DEFAULT_LEARNER_PARALLEL_DAILY_LIMIT);
    expect(cfg.parallelDailyLimit).toBe(40);
    expect(cfg.extractionDailyLimit).toBe(DEFAULT_LEARNER_EXTRACTION_DAILY_LIMIT);
    expect(cfg.extractionDailyLimit).toBe(20);
    expect(cfg.streamHeartbeatSeconds).toBe(DEFAULT_STREAM_HEARTBEAT_SECONDS);
    expect(cfg.streamHeartbeatSeconds).toBe(15);
    expect(cfg.streamLeaseTtlSeconds).toBe(DEFAULT_STREAM_LEASE_TTL_SECONDS);
    expect(cfg.streamLeaseTtlSeconds).toBe(210);
    expect(cfg.unauthIpRateLimitPerMinute).toBe(DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE);
    expect(cfg.unauthIpRateLimitPerMinute).toBe(30);
    expect(cfg.unauthIpLruMaxEntries).toBe(DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES);
    expect(cfg.unauthIpLruMaxEntries).toBe(10_000);
    expect(cfg.adminWorkosUserIds.size).toBe(0);
  });

  it("parses valid env overrides and comma-separated ADMIN_WORKOS_USER_IDS", () => {
    const cfg = parseQuotaConfig({
      GLOBAL_DAILY_AI_BUDGET_USD: "40.5",
      LEARNER_TUTOR_BURST_LIMIT_5M: "12",
      LEARNER_TUTOR_DAILY_LIMIT: "200",
      LEARNER_PARALLEL_DAILY_LIMIT: "60",
      LEARNER_EXTRACTION_DAILY_LIMIT: "30",
      LEARNER_STREAM_HEARTBEAT_SECONDS: "10",
      LEARNER_STREAM_LEASE_TTL_SECONDS: "180",
      UNAUTH_IP_RATE_LIMIT_PER_MINUTE: "45",
      UNAUTH_IP_LRU_MAX_ENTRIES: "5000",
      ADMIN_WORKOS_USER_IDS: " user_ops_1 , user_ops_2 , , user_ops_3 ",
    });

    expect(cfg.globalDailyAiBudgetUsd).toBe(40.5);
    expect(cfg.tutorBurstLimit5m).toBe(12);
    expect(cfg.tutorDailyLimit).toBe(200);
    expect(cfg.parallelDailyLimit).toBe(60);
    expect(cfg.extractionDailyLimit).toBe(30);
    expect(cfg.streamHeartbeatSeconds).toBe(10);
    expect(cfg.streamLeaseTtlSeconds).toBe(180);
    expect(cfg.unauthIpRateLimitPerMinute).toBe(45);
    expect(cfg.unauthIpLruMaxEntries).toBe(5_000);
    expect(isOperatorWorkosUserId("user_ops_1", cfg)).toBe(true);
    expect(isOperatorWorkosUserId("user_ops_2", cfg)).toBe(true);
    expect(isOperatorWorkosUserId("user_regular", cfg)).toBe(false);
  });

  it("transitions global daily spend breaker at exact 80% (soft_shed) and 100% (open) using BigInt math", () => {
    const budget = usdToMicroUsd(25);
    expect(budget).toBe(25_000_000n);
    expect(computeGlobalBudgetState(0n, budget)).toBe("closed");
    expect(computeGlobalBudgetState(19_999_999n, budget)).toBe("closed");
    expect(computeGlobalBudgetState(20_000_000n, budget)).toBe("soft_shed");
    expect(computeGlobalBudgetState(24_999_999n, budget)).toBe("soft_shed");
    expect(computeGlobalBudgetState(25_000_000n, budget)).toBe("open");
    expect(computeGlobalBudgetState(30_000_000n, budget)).toBe("open");
    expect(computeGlobalBudgetState(0n, 0n)).toBe("open");
  });

  it("computes UTC date, next UTC midnight ISO, and positive Retry-After seconds", () => {
    const t = new Date("2026-12-22T23:55:30.000Z");
    expect(formatUtcDate(t)).toBe("2026-12-22");
    expect(nextUtcMidnightIso(t)).toBe("2026-12-23T00:00:00.000Z");
    expect(secondsUntilNextUtcMidnight(t)).toBe(270);

    const exactMidnight = new Date("2026-12-22T00:00:00.000Z");
    expect(secondsUntilNextUtcMidnight(exactMidnight)).toBe(86_400);
  });
});

describe("calm quota and degraded-AI banner model", () => {
  it("produces calm messages without raw HTTP status codes or stack traces", () => {
    const lease = buildQuotaErrorBanner("active_stream_exists", 5);
    expect(lease.tone).toBe("info");
    expect(lease.message).not.toMatch(/\b(409|429|503|402)\b/);
    expect(lease.retryable).toBe(true);

    const burst = buildQuotaErrorBanner("tutor_burst_limit_exceeded", 125);
    expect(burst.message).toMatch(/minute/i);
    expect(burst.message).not.toMatch(/\b(409|429|503|402)\b/);

    const daily = buildQuotaErrorBanner("tutor_daily_limit_exceeded", 3600);
    expect(daily.message).toContain("00:00 UTC");
    expect(daily.message).not.toMatch(/\b(409|429|503|402)\b/);

    const budget = buildQuotaErrorBanner("global_ai_budget_exhausted", 7200);
    expect(budget.tone).toBe("degraded");
    expect(budget.message).toContain("00:00 UTC");
    expect(budget.message).toContain("Lessons");
    expect(budget.message).toContain("Learner Memory");

    const billing = buildQuotaErrorBanner("lithosai_billing_latched", 3600);
    expect(billing.tone).toBe("degraded");
    expect(billing.retryable).toBe(false);
    expect(billing.message).not.toMatch(/\b402\b/);

    const refunded = buildQuotaErrorBanner("length_truncated_empty", null);
    expect(refunded.message.toLowerCase()).toContain("refunded");
    expect(refunded.retryable).toBe(true);

    const softShed = buildStatusBannerFromGlobalAi({
      state: "soft_shed",
      reason: "budget_soft_shed",
      resetAtIso: "2026-12-23T00:00:00.000Z",
      retryAfterSeconds: null,
    });
    expect(softShed?.tone).toBe("info");
    expect(softShed?.message).toContain("00:00 UTC");

    expect(
      buildStatusBannerFromGlobalAi({
        state: "ok",
        reason: null,
        resetAtIso: null,
        retryAfterSeconds: null,
      }),
    ).toBeNull();
  });
});

describe("LithosAI pre-first-byte retry policy & 8s cap", () => {
  it("respects x-should-retry while never overriding non-retryable 402 insufficient_quota", () => {
    const err402WithOverride = classifyLithosAiError(
      402,
      { error: { message: "quota exhausted", code: "insufficient_quota" } },
      { "x-should-retry": "true" },
    );
    expect(err402WithOverride.kind).toBe("insufficient_quota");
    expect(err402WithOverride.retryable).toBe(false);

    const err500NoRetry = classifyLithosAiError(
      500,
      { error: { message: "server error" } },
      { "x-should-retry": "false" },
    );
    expect(err500NoRetry.retryable).toBe(false);

    const err429ForceRetry = classifyLithosAiError(
      429,
      { error: { message: "rate limit" } },
      { "x-should-retry": "true" },
    );
    expect(err429ForceRetry.retryable).toBe(true);
  });

  it("caps retry-after-ms and retry-after waits strictly at 8s (LITHOSAI_RETRY_WAIT_CAP_MS)", async () => {
    const observedDelays: number[] = [];

    const abortController = new AbortController();
    const adapterFastAbort = createLithosAiAdapter({
      apiKey: "test-key",
      baseUrl: "http://127.0.0.1:9/v1",
      maxPreFirstChunkRetries: 2,
      onRetry: (info) => {
        observedDelays.push(info.delayMs);
        abortController.abort();
      },
      fetch: async () =>
        new Response(JSON.stringify({ error: { message: "rate limited" } }), {
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after-ms": "45000",
          },
        }),
    });

    await expect(
      adapterFastAbort.completeJson({
        messages: [{ role: "user", content: "hi" }],
        maxCompletionTokens: 16_384,
        signal: abortController.signal,
      }),
    ).rejects.toBeInstanceOf(LithosAiError);

    expect(observedDelays).toEqual([LITHOSAI_RETRY_WAIT_CAP_MS]);
    expect(observedDelays[0]).toBe(8_000);

    // Same check for seconds-based `retry-after: 30`
    const abort2 = new AbortController();
    const secDelays: number[] = [];
    const adapterSec = createLithosAiAdapter({
      apiKey: "test-key",
      baseUrl: "http://127.0.0.1:9/v1",
      maxPreFirstChunkRetries: 2,
      onRetry: (info) => {
        secDelays.push(info.delayMs);
        abort2.abort();
      },
      fetch: async () =>
        new Response(JSON.stringify({ error: { message: "rate limited" } }), {
          status: 429,
          headers: {
            "content-type": "application/json",
            "retry-after": "30",
          },
        }),
    });

    await expect(
      adapterSec.completeJson({
        messages: [{ role: "user", content: "hi" }],
        maxCompletionTokens: 16_384,
        signal: abort2.signal,
      }),
    ).rejects.toBeInstanceOf(LithosAiError);
    expect(secDelays).toEqual([8_000]);

    // Sanity check 402 never invokes fetch a second time.
    let billingCalls = 0;
    const adapter402 = createLithosAiAdapter({
      apiKey: "test-key",
      baseUrl: "http://127.0.0.1:9/v1",
      maxPreFirstChunkRetries: 2,
      fetch: async () => {
        billingCalls += 1;
        return new Response(
          JSON.stringify({
            error: { message: "Insufficient credits", code: "insufficient_quota" },
          }),
          {
            status: 402,
            headers: {
              "content-type": "application/json",
              "x-should-retry": "true",
            },
          },
        );
      },
    });
    await expect(
      adapter402.completeJson({
        messages: [{ role: "user", content: "hi" }],
        maxCompletionTokens: 16_384,
      }),
    ).rejects.toMatchObject({ kind: "insufficient_quota", retryable: false });
    expect(billingCalls).toBe(1);
  });
});
