import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ALERT_COOLDOWN_MS, type OpsAlertSnapshot } from "@/core/observability/alerts";
import type { AlertPayload, AlertWebhookPort } from "@/core/ports/alert-webhook";
import { VirtualClock } from "@/core/ports/clock";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { parseQuotaConfig } from "@/core/quotas/config";
import { computeLithosAiCostMicroUsd, LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { createDbClient, type DbClient } from "@/db/client";
import {
  getPgBossQueueStatus,
  recordAiCallTelemetry,
  runTelemetryRollupAndPrune,
  syncAndDispatchAlerts,
  upsertServiceHeartbeat,
} from "@/db/repositories/observability";
import { aiCallTelemetry, aiTelemetryDaily, opsAlertStates } from "@/db/schema";
import { startMemoryWorker } from "@/worker/runtime";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

let pg: EphemeralPg18;
let appClient: DbClient;
let adminClient: DbClient;

const noopModel: TutorModelPort = {
  streamCompletion() {
    throw new Error("not used");
  },
  completeJson() {
    throw new Error("not used");
  },
};

function createRecordingWebhook() {
  const sent: AlertPayload[] = [];
  const port: AlertWebhookPort = {
    async send(payload) {
      sent.push(payload);
      return { delivered: true, httpStatus: 200 };
    },
  };
  return { port, sent };
}

function nominalSnapshot(now: Date, overrides: Partial<OpsAlertSnapshot> = {}): OpsAlertSnapshot {
  return {
    now,
    lithosaiBillingLatched: false,
    lithosaiRecentAuth401: false,
    dailySpendUtilizationPct: 5,
    dailySpendUsd: 1.25,
    dailyBudgetUsd: 25,
    multiTurnCalls24h: 10,
    multiTurnCacheHitPct24h: 80,
    dlqCount: 0,
    workerHeartbeatPresent: true,
    workerHeartbeatAgeMs: 10_000,
    teiFallbackDurationMs: 0,
    diskUsedPct: 35,
    ...overrides,
  };
}

beforeAll(async () => {
  pg = await startEphemeralPg18();
  appClient = createDbClient(pg.appUrl, { max: 8 });
  adminClient = createDbClient(pg.adminUrl, { max: 4 });
});

afterAll(async () => {
  await appClient.close();
  await adminClient.close();
  await pg.stop();
});

beforeEach(async () => {
  await adminClient.db.execute(
    sql`TRUNCATE TABLE ai_call_telemetry, ai_telemetry_daily, ops_alert_states, ops_service_heartbeats RESTART IDENTITY`,
  );
});

describe("observability schema grants, rollup math, 90-day prune & alert persistence (real PG18)", () => {
  it("enforces least-privilege grants for intercept_app on operational tables", async () => {
    await recordAiCallTelemetry(appClient.db, {
      provider: "lithosai",
      purpose: "tutor_turn",
      model: LITHOSAI_TUTOR_MODEL,
      turnIndex: 1,
      attemptNumber: 1,
      outcome: "ok",
      httpStatus: 200,
      errorClass: null,
      promptTokens: 1_000,
      cachedTokens: 0,
      completionTokens: 200,
      reasoningTokens: 100,
      costMicroUsd: computeLithosAiCostMicroUsd({
        promptTokens: 1_000,
        cachedTokens: 0,
        completionTokens: 200,
      }),
      ttfbMs: 120,
      ttltMs: 600,
    });

    await expect(
      appClient.pool.query("UPDATE ai_call_telemetry SET prompt_tokens = 999"),
    ).rejects.toThrow(/permission denied/i);

    await expect(appClient.pool.query("DELETE FROM ai_telemetry_daily")).rejects.toThrow(
      /permission denied/i,
    );

    await expect(appClient.pool.query("DELETE FROM ops_alert_states")).rejects.toThrow(
      /permission denied/i,
    );

    await expect(appClient.pool.query("DELETE FROM ops_service_heartbeats")).rejects.toThrow(
      /permission denied/i,
    );
  });

  it("rolls up indefinite daily metrics (turn>=2 cache hit %, p50/p95 latencies, errors, cost) idempotently and prunes raw rows older than 90 days", async () => {
    const now = new Date("2026-12-22T00:15:00.000Z");
    const oldDate = new Date("2026-09-20T12:00:00.000Z"); // 93 days old -> MUST roll up then prune!
    const keptDate = new Date("2026-12-21T10:00:00.000Z"); // 14h old -> MUST roll up AND keep!

    // 1. Old row (>90d)
    await recordAiCallTelemetry(appClient.db, {
      provider: "lithosai",
      purpose: "tutor_turn",
      model: LITHOSAI_TUTOR_MODEL,
      turnIndex: 2,
      attemptNumber: 1,
      outcome: "ok",
      httpStatus: 200,
      errorClass: null,
      promptTokens: 2_000,
      cachedTokens: 1_500,
      completionTokens: 100,
      reasoningTokens: 50,
      costMicroUsd: 6_450n,
      ttfbMs: 250,
      ttltMs: 1_000,
      occurredAt: oldDate,
    });

    // 2. Recent day (2026-12-21): 1 turn-1 call (excluded from multi-turn cache hit %),
    //    plus 4 turn>=2 calls (with ttfb 100, 200, 300, 400 and ttlt 1000, 2000, 3000, 4000, and 1 error!).
    await recordAiCallTelemetry(appClient.db, {
      provider: "lithosai",
      purpose: "tutor_turn",
      model: LITHOSAI_TUTOR_MODEL,
      turnIndex: 1,
      attemptNumber: 1,
      outcome: "ok",
      httpStatus: 200,
      errorClass: null,
      promptTokens: 1_000,
      cachedTokens: 0, // Must NOT drag down multi-turn cache hit %
      completionTokens: 100,
      reasoningTokens: 20,
      costMicroUsd: 9_000n,
      ttfbMs: 500,
      ttltMs: 5_000,
      occurredAt: keptDate,
    });

    const multiTurnSamples = [
      {
        prompt: 1_000,
        cached: 800,
        outcome: "ok" as const,
        status: 200,
        ttfb: 100,
        ttlt: 1_000,
        cost: 6_440n,
      },
      {
        prompt: 1_000,
        cached: 700,
        outcome: "ok" as const,
        status: 200,
        ttfb: 200,
        ttlt: 2_000,
        cost: 6_010n,
      },
      {
        prompt: 1_000,
        cached: 500,
        outcome: "ok" as const,
        status: 200,
        ttfb: 300,
        ttlt: 3_000,
        cost: 6_150n,
      },
      {
        prompt: 1_000,
        cached: 0,
        outcome: "error" as const,
        status: 500,
        ttfb: 400,
        ttlt: 4_000,
        cost: 0n,
      },
    ];
    // Multi-turn totals: prompt=4000, cached=2000 => EXACT cache hit = 50.0%!
    // TTFB values (5 rows): [100, 200, 300, 400, 500] => p50=300, p95=480
    // TTLT values (5 rows): [1000, 2000, 3000, 4000, 5000] => p50=3000, p95=4800
    for (const s of multiTurnSamples) {
      await recordAiCallTelemetry(appClient.db, {
        provider: "lithosai",
        purpose: "tutor_turn",
        model: LITHOSAI_TUTOR_MODEL,
        turnIndex: 2,
        attemptNumber: 1,
        outcome: s.outcome,
        httpStatus: s.status,
        errorClass: s.outcome === "error" ? "upstream_server_error" : null,
        promptTokens: s.prompt,
        cachedTokens: s.cached,
        completionTokens: 100,
        reasoningTokens: 40,
        costMicroUsd: s.cost,
        ttfbMs: s.ttfb,
        ttltMs: s.ttlt,
        occurredAt: keptDate,
      });
    }

    const first = await runTelemetryRollupAndPrune(appClient.db, { now, retentionDays: 90 });
    expect(first.prunedRows).toBe(1);
    expect(first.rolledUpGroups).toBe(2);

    // Re-running rollup is strictly idempotent.
    const second = await runTelemetryRollupAndPrune(appClient.db, { now, retentionDays: 90 });
    expect(second.prunedRows).toBe(0);

    const rollups = await appClient.db.select().from(aiTelemetryDaily);
    expect(rollups).toHaveLength(2);

    const oldRollup = rollups.find((r) => r.utcDate === "2026-09-20");
    expect(oldRollup).toMatchObject({
      callCount: 1,
      errorCount: 0,
      multiTurnCalls: 1,
      multiTurnCacheHitPct: 75,
      costMicroUsd: 6_450n,
      ttfbP50Ms: 250,
      ttltP50Ms: 1_000,
    });

    const keptRollup = rollups.find((r) => r.utcDate === "2026-12-21");
    expect(keptRollup).toMatchObject({
      callCount: 5,
      errorCount: 1,
      multiTurnCalls: 4,
      multiTurnPromptTokens: 4_000n,
      multiTurnCachedTokens: 2_000n,
      multiTurnCacheHitPct: 50,
      ttfbP50Ms: 300,
      ttfbP95Ms: 480,
      ttltP50Ms: 3_000,
      ttltP95Ms: 4_800,
      costMicroUsd: 27_600n,
    });

    // Only the 5 recent raw rows remain; old row was pruned AFTER rolling up.
    const remainingRaw = await appClient.db.select().from(aiCallTelemetry);
    expect(remainingRaw).toHaveLength(5);
  });

  it("persists 15-minute cooldown deduplication and emits immediate recovery webhooks", async () => {
    const webhook = createRecordingWebhook();
    const t0 = new Date("2026-12-22T12:00:00.000Z");

    const r1 = await syncAndDispatchAlerts(
      appClient.db,
      nominalSnapshot(t0, { lithosaiBillingLatched: true }),
      webhook.port,
      t0,
    );
    expect(r1.fired).toContain("lithosai_billing_402");
    expect(webhook.sent).toHaveLength(1);
    expect(webhook.sent[0]?.severity).toBe("P1");

    // 5 minutes later -> suppressed.
    const t5 = new Date(t0.getTime() + 5 * 60_000);
    const r2 = await syncAndDispatchAlerts(
      appClient.db,
      nominalSnapshot(t5, { lithosaiBillingLatched: true }),
      webhook.port,
      t5,
    );
    expect(r2.suppressed).toContain("lithosai_billing_402");
    expect(webhook.sent).toHaveLength(1);

    // 15 minutes later -> fires reminder again.
    const t15 = new Date(t0.getTime() + ALERT_COOLDOWN_MS);
    const r3 = await syncAndDispatchAlerts(
      appClient.db,
      nominalSnapshot(t15, { lithosaiBillingLatched: true }),
      webhook.port,
      t15,
    );
    expect(r3.fired).toContain("lithosai_billing_402");
    expect(webhook.sent).toHaveLength(2);

    // 30 seconds later condition clears -> IMMEDIATE recovery notice!
    const tRecover = new Date(t15.getTime() + 30_000);
    const r4 = await syncAndDispatchAlerts(
      appClient.db,
      nominalSnapshot(tRecover, { lithosaiBillingLatched: false }),
      webhook.port,
      tRecover,
    );
    expect(r4.recovered).toContain("lithosai_billing_402");
    expect(webhook.sent).toHaveLength(3);
    expect(webhook.sent[2]?.severity).toBe("recovery");

    const states = await appClient.db.select().from(opsAlertStates);
    const billing = states.find((s) => s.alertKey === "lithosai_billing_402");
    expect(billing?.active).toBe(false);
    expect(billing?.fireCount).toBe(2);
    expect(billing?.lastRecoveredAt?.toISOString()).toBe(tRecover.toISOString());
  });

  it("writes worker heartbeat, schedules 00:15 UTC rollup job, and exposes pg-boss queue/DLQ status", async () => {
    const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-worker-hb-"));
    const heartbeatFilePath = path.join(tempDir, "heartbeat");
    const clock = new VirtualClock(new Date("2026-12-22T00:10:00.000Z"));
    const worker = await startMemoryWorker({
      databaseUrl: pg.appUrl,
      db: appClient.db,
      model: noopModel,
      embeddingPort: null,
      clock,
      quotaConfig: parseQuotaConfig({}),
      registerSchedules: true,
      heartbeatFilePath,
    });

    try {
      const schedules = await adminClient.db.execute<{
        name: string;
        cron: string;
        timezone: string;
      }>(
        sql`SELECT name, cron, timezone FROM pgboss.schedule WHERE name = 'ai-telemetry-daily-rollup'`,
      );
      expect(schedules.rows).toHaveLength(1);
      expect(schedules.rows[0]?.cron).toBe("15 0 * * *");
      expect(schedules.rows[0]?.timezone).toBe("UTC");

      expect(fs.existsSync(heartbeatFilePath)).toBe(true);
      expect(fs.readFileSync(heartbeatFilePath, "utf8").trim()).toBe(String(clock.now().getTime()));
      expect(fs.readdirSync(tempDir).filter((f) => f.includes(".tmp."))).toEqual([]);

      await upsertServiceHeartbeat(appClient.db, "worker", clock.now(), { instance: "test" });
      const queueStatus = await getPgBossQueueStatus(appClient.db, clock.now());
      expect(queueStatus.workerHeartbeat.present).toBe(true);
      expect(queueStatus.workerHeartbeat.stale).toBe(false);
      expect(queueStatus.dlqCount).toBe(0);
    } finally {
      await worker.stop();
      expect(fs.existsSync(heartbeatFilePath)).toBe(false);
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
