import { sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { parseQuotaConfig } from "@/core/quotas/config";
import { LithosAiError } from "@/core/tutor/errors";
import { createDbClient, type DbClient } from "@/db/client";
import { upsertServiceHeartbeat } from "@/db/repositories/observability";
import { latchBillingBreaker, listCircuitBreakers } from "@/db/repositories/quotas";
import { handleAdminOpsGet, handleAdminOpsTestAndResumePost } from "@/lib/api/admin-ops-handler";
import { handleDeepHealthGet } from "@/lib/api/deep-health-handler";
import { handleHealthGet } from "@/lib/api/health-handler";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

let pg: EphemeralPg18;
let appClient: DbClient;
let adminClient: DbClient;

const OPERATOR_ID = "user_operator_1";
const LEARNER_ID = "user_learner_1";
const OPS_TOKEN = "ops-secret-token-for-deep-health-tests-32chars";

const quotaConfig = parseQuotaConfig({
  ADMIN_WORKOS_USER_IDS: OPERATOR_ID,
  GLOBAL_DAILY_AI_BUDGET_USD: "25",
});

function fakeAuth(identity: AuthenticatedIdentity | null): AuthPort {
  return {
    async getAuthenticatedIdentity() {
      return identity;
    },
    async getSignInUrl() {
      return "https://auth.example.com/login";
    },
  };
}

const operatorAuth = fakeAuth({
  workosUserId: OPERATOR_ID,
  email: "op@example.com",
  emailVerified: true,
  sessionId: "sess_op",
});

const learnerAuth = fakeAuth({
  workosUserId: LEARNER_ID,
  email: "learner@example.com",
  emailVerified: true,
  sessionId: "sess_learner",
});

const anonAuth = fakeAuth(null);

function makeProbeModel(mode: "ok" | "fail_402"): TutorModelPort {
  return {
    streamCompletion() {
      throw new Error("not used");
    },
    async completeJson() {
      if (mode === "fail_402") {
        throw new LithosAiError({
          message: "insufficient account credit",
          kind: "insufficient_quota",
          httpStatus: 402,
          retryable: false,
          errorCode: "insufficient_quota",
        });
      }
      return {
        content: '{"ok":true}',
        reasoningContent: null,
        toolCalls: [],
        finishReason: "stop",
        usage: {
          promptTokens: 50,
          cachedTokens: 0,
          completionTokens: 10,
          reasoningTokens: 0,
          totalTokens: 60,
        },
        httpStatus: 200,
        ttfbMs: 80,
        ttltMs: 120,
      };
    },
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
    sql`TRUNCATE TABLE ai_call_telemetry, ai_telemetry_daily, global_daily_ai_spend, ops_alert_states, ops_service_heartbeats RESTART IDENTITY`,
  );
  await adminClient.db.execute(
    sql`UPDATE system_circuit_breakers SET state = 'closed', opened_at = NULL, cooldown_until = NULL, failure_count = 0, meta = '{}'::jsonb`,
  );
});

describe("GET /api/health vs GET /api/health/deep", () => {
  it("keeps public GET /api/health at 200 during AI/TEI outages while deep health reports degraded subsystems", async () => {
    const now = new Date("2026-12-22T12:00:00.000Z");
    await latchBillingBreaker(appClient.db, { reason: "402", now });
    await upsertServiceHeartbeat(appClient.db, "worker", new Date(now.getTime() - 10 * 60_000));

    const publicHealth = await handleHealthGet(appClient.pool);
    expect(publicHealth.status).toBe(200);
    expect(await publicHealth.json()).toMatchObject({ status: "ok", database: "ok" });

    const deepReq = new NextRequest("http://127.0.0.1:3000/api/health/deep", {
      headers: { authorization: `Bearer ${OPS_TOKEN}` },
    });
    const deepRes = await handleDeepHealthGet(deepReq, {
      auth: anonAuth,
      db: appClient.db,
      pool: appClient.pool,
      clock: new VirtualClock(now),
      quotaConfig,
      opsHealthToken: OPS_TOKEN,
      checkTeiHealth: async () => ({ configured: true, healthy: false, latencyMs: 500 }),
      getDiskUsage: async () => ({
        path: "/",
        totalBytes: 100_000,
        freeBytes: 10_000,
        usedPct: 90,
        freePct: 10,
      }),
    });
    expect(deepRes.status).toBe(200);
    const body = (await deepRes.json()) as {
      status: string;
      subsystems: Record<string, { status: string }>;
    };
    expect(body.status).toBe("degraded");
    expect(body.subsystems.postgres?.status).toBe("healthy");
    expect(body.subsystems.tei?.status).toBe("degraded");
    expect(body.subsystems.circuitBreakers?.status).toBe("degraded");
    expect(body.subsystems.disk?.status).toBe("degraded");
  });

  it("rejects unauthenticated, wrong Bearer, empty configured token, and non-admin callers on GET /api/health/deep", async () => {
    const baseDeps = {
      db: appClient.db,
      pool: appClient.pool,
      quotaConfig,
      opsHealthToken: OPS_TOKEN,
      checkTeiHealth: async () => ({ configured: true, healthy: true, latencyMs: 10 }),
      getDiskUsage: async () => ({
        path: "/",
        totalBytes: 100_000,
        freeBytes: 60_000,
        usedPct: 40,
        freePct: 60,
      }),
    };

    const unauth = await handleDeepHealthGet(
      new NextRequest("http://127.0.0.1:3000/api/health/deep"),
      { ...baseDeps, auth: anonAuth },
    );
    expect(unauth.status).toBe(401);

    const badBearer = await handleDeepHealthGet(
      new NextRequest("http://127.0.0.1:3000/api/health/deep", {
        headers: { authorization: "Bearer wrong-token" },
      }),
      { ...baseDeps, auth: operatorAuth },
    );
    expect(badBearer.status).toBe(401);

    const emptyToken = await handleDeepHealthGet(
      new NextRequest("http://127.0.0.1:3000/api/health/deep", {
        headers: { authorization: "Bearer anything" },
      }),
      { ...baseDeps, auth: anonAuth, opsHealthToken: "" },
    );
    expect(emptyToken.status).toBe(401);

    const nonAdmin = await handleDeepHealthGet(
      new NextRequest("http://127.0.0.1:3000/api/health/deep"),
      { ...baseDeps, auth: learnerAuth },
    );
    expect(nonAdmin.status).toBe(403);

    const adminOk = await handleDeepHealthGet(
      new NextRequest("http://127.0.0.1:3000/api/health/deep"),
      { ...baseDeps, auth: operatorAuth },
    );
    expect(adminOk.status).toBe(200);
  });
});

describe("admin ops API & LithosAI 402 Test & Resume", () => {
  it("gates GET /api/admin/ops and POST /api/admin/ops/test-and-resume strictly to operators", async () => {
    const deniedGet = await handleAdminOpsGet({
      auth: learnerAuth,
      db: appClient.db,
      pool: appClient.pool,
      quotaConfig,
    });
    expect(deniedGet.status).toBe(403);

    const deniedProbe = await handleAdminOpsTestAndResumePost({
      auth: learnerAuth,
      db: appClient.db,
      pool: appClient.pool,
      quotaConfig,
      probeModel: makeProbeModel("ok"),
    });
    expect(deniedProbe.status).toBe(403);

    const okGet = await handleAdminOpsGet({
      auth: operatorAuth,
      db: appClient.db,
      pool: appClient.pool,
      quotaConfig,
      checkTeiHealth: async () => ({ configured: true, healthy: true, latencyMs: 5 }),
      getDiskUsage: async () => ({
        path: "/",
        totalBytes: 100_000,
        freeBytes: 70_000,
        usedPct: 30,
        freePct: 70,
      }),
    });
    expect(okGet.status).toBe(200);
    const payload = (await okGet.json()) as {
      breakers: unknown[];
      health: { subsystems: Record<string, unknown> };
    };
    expect(payload.breakers).toHaveLength(5);
    expect(payload.health.subsystems.postgres).toBeDefined();
  });

  it("keeps lithosai_billing_402 latched when probe fails and resets it only when probe succeeds", async () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    await latchBillingBreaker(appClient.db, { reason: "account empty", now: clock.now() });
    let recoveryTriggered = false;

    const failed = await handleAdminOpsTestAndResumePost({
      auth: operatorAuth,
      db: appClient.db,
      pool: appClient.pool,
      clock,
      quotaConfig,
      probeModel: makeProbeModel("fail_402"),
      onAlertCheckNeeded: async () => {
        recoveryTriggered = true;
      },
    });
    expect(failed.status).toBe(502);
    expect(await failed.json()).toMatchObject({ resumed: false, error: "probe_failed" });
    expect(recoveryTriggered).toBe(false);

    const stillOpen = (await listCircuitBreakers(appClient.db)).find(
      (b) => b.breakerKey === "lithosai_billing_402",
    );
    expect(stillOpen?.state).toBe("open");

    const succeeded = await handleAdminOpsTestAndResumePost({
      auth: operatorAuth,
      db: appClient.db,
      pool: appClient.pool,
      clock,
      quotaConfig,
      probeModel: makeProbeModel("ok"),
      onAlertCheckNeeded: async () => {
        recoveryTriggered = true;
      },
    });
    expect(succeeded.status).toBe(200);
    expect(await succeeded.json()).toMatchObject({
      resumed: true,
      probe: { ok: true, httpStatus: 200 },
    });
    expect(recoveryTriggered).toBe(true);

    const nowClosed = (await listCircuitBreakers(appClient.db)).find(
      (b) => b.breakerKey === "lithosai_billing_402",
    );
    expect(nowClosed?.state).toBe("closed");
  });
});
