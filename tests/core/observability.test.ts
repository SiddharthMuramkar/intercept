import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import {
  ALERT_COOLDOWN_MS,
  DISK_USED_ALERT_PCT,
  decideAlertTransition,
  evaluateAlertConditions,
  type OpsAlertSnapshot,
  type OpsAlertStateRecord,
} from "@/core/observability/alerts";
import { createRedactedLogger, sanitizeLogValue } from "@/core/observability/logger";
import { computeLithosAiCostMicroUsd } from "@/core/tutor/constants";

function createCaptureLogger(level = "debug") {
  const lines: string[] = [];
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString("utf8"));
      callback();
    },
  });
  const logger = createRedactedLogger({ level, destination });
  return {
    logger,
    readEntries: () =>
      lines
        .join("")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>),
    readRaw: () => lines.join(""),
  };
}

function baseAlertSnapshot(overrides: Partial<OpsAlertSnapshot> = {}): OpsAlertSnapshot {
  return {
    now: new Date("2026-12-22T12:00:00.000Z"),
    lithosaiBillingLatched: false,
    lithosaiRecentAuth401: false,
    dailySpendUtilizationPct: 10,
    dailySpendUsd: 2.5,
    dailyBudgetUsd: 25,
    multiTurnCalls24h: 10,
    multiTurnCacheHitPct24h: 82.5,
    dlqCount: 0,
    workerHeartbeatAgeMs: 15_000,
    workerHeartbeatPresent: true,
    teiFallbackDurationMs: 0,
    diskUsedPct: 40,
    ...overrides,
  };
}

describe("LithosAI cost math single source of truth", () => {
  it("computes exact micro-USD without double-counting reasoning_tokens", () => {
    expect(
      computeLithosAiCostMicroUsd({
        promptTokens: 1_000_000,
        cachedTokens: 0,
        completionTokens: 0,
      }),
    ).toBe(6_000_000n);

    expect(
      computeLithosAiCostMicroUsd({
        promptTokens: 1_000_000,
        cachedTokens: 1_000_000,
        completionTokens: 0,
      }),
    ).toBe(300_000n);

    // reasoning_tokens (500k) is inside completionTokens (1M) — cost stays $30, never $45.
    const withReasoning = {
      promptTokens: 10_000,
      cachedTokens: 6_000,
      completionTokens: 2_000,
      reasoningTokens: 1_500,
    };
    // (10_000 - 6_000) * 6 + 6_000 * 0.3 + 2_000 * 30 = 24_000 + 1_800 + 60_000 = 85_800
    expect(computeLithosAiCostMicroUsd(withReasoning)).toBe(85_800n);
  });
});

describe("pino structured stdout logging redaction", () => {
  it("redacts prompts, completions, reasoning_content, tokens, cookies, API keys, PII emails, and answer keys at any depth", () => {
    const capture = createCaptureLogger("debug");

    const secrets = {
      prompt: "SECRET_PROMPT_TEXT",
      messages: [{ role: "user", content: "SECRET_USER_MESSAGE" }],
      completion: "SECRET_COMPLETION_TEXT",
      reasoningContent: "SECRET_REASONING_CAMEL",
      reasoning_content: "SECRET_REASONING_SNAKE",
      apiKey: "sk-live-supersecret123456789",
      authorization: "Bearer eyJhbGciOiJIUzI1NiJ9.supersecret.sig",
      cookie: "wos-session=supersecretcookievalue; Path=/",
      email: "learner@example.com",
      DATABASE_URL: "postgresql://intercept_app:dbpass999@postgres:5432/intercept",
      correctOption: "C",
      winningRationale: "SECRET_WINNING_RATIONALE",
      distractorRationales: { A: "SECRET_DISTRACTOR_A" },
      distractorMisconceptions: { A: "MIS-LOOP-01" },
      nested: {
        deep: {
          more: {
            learnerEmail: "deep.learner@example.org",
            systemPrompt: "SECRET_SYSTEM_PROMPT",
            LITHOSAI_API_KEY: "sk-lithos-secretkey99999",
            OPS_HEALTH_TOKEN: "ops-health-secret-token",
            answerKey: "SECRET_ANSWER_KEY",
          },
        },
      },
      err: new Error(
        "Upstream failed for learner@example.com with Bearer tok_secret_12345 and sk-err_987654321012 and postgresql://admin:pw@db:5432/intercept",
      ),
      safeCount: 42,
      safeRoute: "/api/health/deep",
    };

    capture.logger.info(secrets, "test event with secrets");

    const raw = capture.readRaw();
    const entries = capture.readEntries();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.safeCount).toBe(42);
    expect(entries[0]?.safeRoute).toBe("/api/health/deep");

    const forbiddenFragments = [
      "SECRET_PROMPT_TEXT",
      "SECRET_USER_MESSAGE",
      "SECRET_COMPLETION_TEXT",
      "SECRET_REASONING_CAMEL",
      "SECRET_REASONING_SNAKE",
      "sk-live-supersecret123456789",
      "eyJhbGciOiJIUzI1NiJ9",
      "supersecretcookievalue",
      "learner@example.com",
      "deep.learner@example.org",
      "dbpass999",
      "SECRET_WINNING_RATIONALE",
      "SECRET_DISTRACTOR_A",
      "SECRET_SYSTEM_PROMPT",
      "sk-lithos-secretkey99999",
      "ops-health-secret-token",
      "SECRET_ANSWER_KEY",
      "tok_secret_12345",
      "sk-err_987654321012",
      "admin:pw@",
    ];

    for (const secret of forbiddenFragments) {
      expect(raw, `Log output must not contain ${secret}`).not.toContain(secret);
    }
    expect(entries[0]?.correctOption).toBe("[REDACTED]");
  });

  it("handles circular references and BigInt values safely without throwing", () => {
    const obj: Record<string, unknown> = { costMicroUsd: 85_800n };
    obj.self = obj;
    const sanitized = sanitizeLogValue(obj) as Record<string, unknown>;
    expect(sanitized.costMicroUsd).toBe("85800");
    expect(sanitized.self).toBe("[Circular]");
  });
});

describe("alert condition evaluation & 15-minute cooldown / recovery", () => {
  it("keeps all alert conditions clear under nominal conditions", () => {
    const evaluations = evaluateAlertConditions(baseAlertSnapshot());
    expect(evaluations.every((ev) => !ev.firing)).toBe(true);
    expect(evaluations.map((ev) => ev.alertKey).sort()).toEqual([
      "cache_hit_low_24h",
      "daily_spend_100",
      "daily_spend_80",
      "disk_usage_high",
      "lithosai_auth_401",
      "lithosai_billing_402",
      "pgboss_dlq",
      "tei_fallback_sustained",
      "worker_stale",
    ]);
  });

  it("fires every specified alert condition when thresholds are breached", () => {
    const evaluations = evaluateAlertConditions(
      baseAlertSnapshot({
        lithosaiBillingLatched: true,
        lithosaiRecentAuth401: true,
        dailySpendUtilizationPct: 100,
        dailySpendUsd: 25,
        multiTurnCalls24h: 10,
        multiTurnCacheHitPct24h: 59.9,
        dlqCount: 2,
        workerHeartbeatAgeMs: 5 * 60 * 1_000 + 1,
        teiFallbackDurationMs: 5 * 60 * 1_000 + 1,
        diskUsedPct: DISK_USED_ALERT_PCT + 0.1,
      }),
    );

    const firingByKey = new Map(evaluations.map((ev) => [ev.alertKey, ev]));
    expect(firingByKey.get("lithosai_billing_402")?.firing).toBe(true);
    expect(firingByKey.get("lithosai_billing_402")?.severity).toBe("P1");
    expect(firingByKey.get("lithosai_auth_401")?.firing).toBe(true);
    expect(firingByKey.get("lithosai_auth_401")?.severity).toBe("P1");
    expect(firingByKey.get("daily_spend_80")?.firing).toBe(true);
    expect(firingByKey.get("daily_spend_100")?.firing).toBe(true);
    expect(firingByKey.get("daily_spend_100")?.severity).toBe("P1");
    expect(firingByKey.get("cache_hit_low_24h")?.firing).toBe(true);
    expect(firingByKey.get("pgboss_dlq")?.firing).toBe(true);
    expect(firingByKey.get("worker_stale")?.firing).toBe(true);
    expect(firingByKey.get("worker_stale")?.severity).toBe("P1");
    expect(firingByKey.get("tei_fallback_sustained")?.firing).toBe(true);
    expect(firingByKey.get("disk_usage_high")?.firing).toBe(true);

    // Below 10 multi-turn calls in 24h, cache_hit_low_24h stays suppressed.
    const lowVolume = new Map(
      evaluateAlertConditions(
        baseAlertSnapshot({
          multiTurnCalls24h: 9,
          multiTurnCacheHitPct24h: 10,
        }),
      ).map((ev) => [ev.alertKey, ev]),
    );
    expect(lowVolume.get("cache_hit_low_24h")?.firing).toBe(false);
  });

  it("enforces 15-minute per-key cooldown deduplication and immediate recovery notice", () => {
    const t0 = new Date("2026-12-22T12:00:00.000Z");
    const firingEval = evaluateAlertConditions(
      baseAlertSnapshot({ lithosaiBillingLatched: true, now: t0 }),
    ).find((ev) => ev.alertKey === "lithosai_billing_402");
    if (!firingEval) throw new Error("missing lithosai_billing_402 condition");

    // First occurrence fires immediately.
    expect(decideAlertTransition(null, firingEval, t0)).toBe("fire");

    const activeState: OpsAlertStateRecord = {
      alertKey: "lithosai_billing_402",
      active: true,
      severity: "P1",
      lastFiredAt: t0,
      lastRecoveredAt: null,
      fireCount: 1,
    };

    // Within 15m -> suppressed.
    expect(decideAlertTransition(activeState, firingEval, new Date(t0.getTime() + 60_000))).toBe(
      "suppress",
    );
    expect(
      decideAlertTransition(
        activeState,
        firingEval,
        new Date(t0.getTime() + ALERT_COOLDOWN_MS - 1),
      ),
    ).toBe("suppress");

    // At exactly 15m -> re-fires.
    expect(
      decideAlertTransition(activeState, firingEval, new Date(t0.getTime() + ALERT_COOLDOWN_MS)),
    ).toBe("fire");

    // Clearing condition fires recovery IMMEDIATELY (even 10s after last alert!).
    const clearEval = evaluateAlertConditions(
      baseAlertSnapshot({ lithosaiBillingLatched: false, now: new Date(t0.getTime() + 10_000) }),
    ).find((ev) => ev.alertKey === "lithosai_billing_402");
    if (!clearEval) throw new Error("missing lithosai_billing_402 condition");

    expect(decideAlertTransition(activeState, clearEval, new Date(t0.getTime() + 10_000))).toBe(
      "recover",
    );
  });
});
