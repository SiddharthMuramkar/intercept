import { expect, test } from "@playwright/test";
import pg from "pg";
import type { AlertPayload } from "@/core/ports/alert-webhook";
import { getE2EAdminDatabaseUrl, getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

function getLithosDebugUrl(): string {
  const url = process.env.E2E_LITHOSAI_STUB_URL;
  if (!url) throw new Error("E2E_LITHOSAI_STUB_URL not set");
  return url;
}

function getTeiDebugUrl(): string {
  const url = process.env.E2E_TEI_STUB_URL;
  if (!url) throw new Error("E2E_TEI_STUB_URL not set");
  return url;
}

function getAlertDebugUrl(): string {
  const url = process.env.E2E_ALERT_WEBHOOK_STUB_URL;
  if (!url) throw new Error("E2E_ALERT_WEBHOOK_STUB_URL not set");
  return url;
}

function getOpsHealthToken(): string {
  const token = process.env.E2E_OPS_HEALTH_TOKEN;
  if (!token) throw new Error("E2E_OPS_HEALTH_TOKEN not set");
  return token;
}

async function resetObservabilityState(): Promise<void> {
  await fetch(`${getLithosDebugUrl()}/__debug/reset`, { method: "POST" });
  await fetch(`${getTeiDebugUrl()}/__debug/reset`, { method: "POST" });
  await fetch(`${getAlertDebugUrl()}/__debug/reset`, { method: "POST" });

  const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
  await client.connect();
  try {
    await client.query(
      "TRUNCATE TABLE ai_call_telemetry, ai_telemetry_daily, ops_alert_states, global_daily_ai_spend, learner_active_streams RESTART IDENTITY",
    );
    await client.query(
      `UPDATE system_circuit_breakers
       SET state = 'closed', opened_at = NULL, cooldown_until = NULL, failure_count = 0, meta = '{}'::jsonb`,
    );
  } finally {
    await client.end();
  }
}

test.describe("Observability telemetry, deep health, webhook alerts & /admin/ops E2E", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async () => {
    await resetObservabilityState();
  });

  test.afterAll(async () => {
    await resetObservabilityState();
  });

  test("gates /api/health/deep via Bearer token or operator session while public /api/health stays 200 during TEI outage", async ({
    browser,
    request,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const opsToken = getOpsHealthToken();

    await fetch(`${getTeiDebugUrl()}/__debug/mode`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "error_500" }),
    });

    // Public liveness remains 200 during TEI outage.
    const pub = await request.get(`${baseUrl}/api/health`);
    expect(pub.status()).toBe(200);

    // Unauthenticated & wrong Bearer rejected with 401.
    expect((await request.get(`${baseUrl}/api/health/deep`)).status()).toBe(401);
    expect(
      (
        await request.get(`${baseUrl}/api/health/deep`, {
          headers: { authorization: "Bearer wrong-token" },
        })
      ).status(),
    ).toBe(401);

    // Valid Bearer returns 200 with all 6 subsystems and TEI marked degraded.
    const deepBearer = await request.get(`${baseUrl}/api/health/deep`, {
      headers: { authorization: `Bearer ${opsToken}` },
    });
    expect(deepBearer.status()).toBe(200);
    const body = (await deepBearer.json()) as {
      status: string;
      subsystems: Record<string, { status: string }>;
    };
    expect(body.status).toBe("degraded");
    expect(Object.keys(body.subsystems).sort()).toEqual([
      "circuitBreakers",
      "dailySpend",
      "disk",
      "pgBoss",
      "postgres",
      "tei",
    ]);
    expect(body.subsystems.postgres?.status).toBe("healthy");
    expect(body.subsystems.tei?.status).toBe("degraded");

    // Non-admin learner gets 403 on /api/health/deep, /api/admin/ops, and denied view on /admin/ops.
    const learnerCtx = await browser.newContext();
    try {
      await seedAuthCookie(learnerCtx, {
        workosUserId: "user_e2e_non_admin_ops",
        email: "non-admin@example.com",
        emailVerified: true,
      });
      expect((await learnerCtx.request.get(`${baseUrl}/api/health/deep`)).status()).toBe(403);
      expect((await learnerCtx.request.get(`${baseUrl}/api/admin/ops`)).status()).toBe(403);
      expect(
        (await learnerCtx.request.post(`${baseUrl}/api/admin/ops/test-and-resume`)).status(),
      ).toBe(403);

      const page = await learnerCtx.newPage();
      await page.goto(`${baseUrl}/admin/ops`);
      await expect(page.getByTestId("admin-ops-denied")).toBeVisible();
      await expect(page.getByTestId("admin-ops-dashboard")).toHaveCount(0);
    } finally {
      await learnerCtx.close();
    }
  });

  test("records telemetry, fires deduplicated 402 webhook alert, gates Test & Resume probe, and emits recovery webhook", async ({
    browser,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const learnerCtx = await browser.newContext();
    const operatorCtx = await browser.newContext();

    try {
      await seedAuthCookie(learnerCtx, {
        workosUserId: "user_e2e_ops_telemetry",
        email: "ops-learner@example.com",
        emailVerified: true,
      });
      await seedAuthCookie(operatorCtx, {
        workosUserId: "user_e2e_operator",
        email: "operator@example.com",
        emailVerified: true,
      });

      const learnerPage = await learnerCtx.newPage();
      await learnerPage.goto(`${baseUrl}/learn/lesson-1-1`);
      await learnerPage.getByTestId("tutor-toggle").click();
      await learnerPage.getByTestId("tutor-input").fill("Briefly explain stop_reason.");
      await learnerPage.getByTestId("tutor-send").click();
      await expect(learnerPage.getByTestId("tutor-stop")).toHaveCount(0);
      await expect(learnerPage.getByText(/Always check response\.stop_reason/i)).toBeVisible();

      // Verify per-HTTP-call telemetry row was persisted in PG18.
      await expect
        .poll(async () => {
          const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
          await client.connect();
          try {
            const res = await client.query<{ count: string }>(
              "SELECT COUNT(*)::text AS count FROM ai_call_telemetry WHERE provider = 'lithosai' AND outcome = 'ok'",
            );
            return Number(res.rows[0]?.count ?? "0");
          } finally {
            await client.end();
          }
        })
        .toBeGreaterThanOrEqual(1);

      // Force LithosAI 402 to latch breaker and fire P1 alert webhook.
      await fetch(`${getLithosDebugUrl()}/__debug/mode`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "error_402" }),
      });

      await learnerPage.getByTestId("tutor-input").fill("Trigger 402 billing latch now.");
      await learnerPage.getByTestId("tutor-send").click();
      await expect(learnerPage.getByTestId("ai-status-banner")).toHaveAttribute(
        "data-ai-code",
        "lithosai_billing_latched",
      );

      // Wait for outbound JSON webhook alert.
      await expect
        .poll(async () => {
          const state = (await (await fetch(`${getAlertDebugUrl()}/__debug/state`)).json()) as {
            received: AlertPayload[];
          };
          return state.received.filter(
            (a) => a.alertKey === "lithosai_billing_402" && a.severity === "P1",
          ).length;
        })
        .toBe(1);

      // Operator opens /admin/ops and inspects live state.
      const opPage = await operatorCtx.newPage();
      await opPage.goto(`${baseUrl}/admin/ops`);
      await expect(opPage.getByTestId("admin-ops-dashboard")).toBeVisible();
      await expect(opPage.getByTestId("breaker-state-lithosai_billing_402")).toHaveText("open");
      await expect(opPage.getByTestId("alert-row-lithosai_billing_402")).toBeVisible();

      // Test & Resume while LithosAI still returns 402 -> stays open with clear error feedback!
      await opPage.getByTestId("test-and-resume-button").click();
      await expect(opPage.getByTestId("ops-action-feedback")).toContainText("402");
      await expect(opPage.getByTestId("breaker-state-lithosai_billing_402")).toHaveText("open");

      // Dedup check: still only ONE P1 alert fired for lithosai_billing_402 within 15m.
      const midState = (await (await fetch(`${getAlertDebugUrl()}/__debug/state`)).json()) as {
        received: AlertPayload[];
      };
      expect(
        midState.received.filter(
          (a) => a.alertKey === "lithosai_billing_402" && a.severity === "P1",
        ),
      ).toHaveLength(1);

      // Restore LithosAI stub -> Test & Resume clears latch AND emits immediate recovery webhook!
      await fetch(`${getLithosDebugUrl()}/__debug/mode`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "ok" }),
      });

      await opPage.getByTestId("test-and-resume-button").click();
      await expect(opPage.getByTestId("ops-action-feedback")).toContainText("cleared");
      await expect(opPage.getByTestId("breaker-state-lithosai_billing_402")).toHaveText("closed");

      await expect
        .poll(async () => {
          const state = (await (await fetch(`${getAlertDebugUrl()}/__debug/state`)).json()) as {
            received: AlertPayload[];
          };
          return state.received.filter(
            (a) => a.alertKey === "lithosai_billing_402" && a.severity === "recovery",
          ).length;
        })
        .toBe(1);
    } finally {
      await learnerCtx.close();
      await operatorCtx.close();
    }
  });
});
