import { expect, test } from "@playwright/test";
import pg from "pg";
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

function getParallelDebugUrl(): string {
  const url = process.env.E2E_PARALLEL_STUB_URL;
  if (!url) throw new Error("E2E_PARALLEL_STUB_URL not set");
  return url;
}

async function setAllStubModes(
  lithosMode: "ok" | "error_402" | "error_500",
  teiMode: "ok" | "error_500",
  parallelMode: "ok" | "error_500",
): Promise<void> {
  await fetch(`${getLithosDebugUrl()}/__debug/mode`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode: lithosMode }),
  });
  await fetch(`${getTeiDebugUrl()}/__debug/mode`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode: teiMode }),
  });
  await fetch(`${getParallelDebugUrl()}/__debug/mode`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ mode: parallelMode }),
  });
}

async function resetAllStubsAndBreakers(): Promise<void> {
  await fetch(`${getLithosDebugUrl()}/__debug/reset`, { method: "POST" });
  await fetch(`${getTeiDebugUrl()}/__debug/reset`, { method: "POST" });
  await fetch(`${getParallelDebugUrl()}/__debug/reset`, { method: "POST" });

  const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
  await client.connect();
  try {
    await client.query("DELETE FROM global_daily_ai_spend");
    await client.query("DELETE FROM learner_active_streams");
    await client.query(
      `UPDATE system_circuit_breakers
       SET state = 'closed', opened_at = NULL, cooldown_until = NULL, failure_count = 0, meta = '{}'::jsonb`,
    );
  } finally {
    await client.end();
  }
}

test.describe("Outage resilience, calm quota/breaker banners & unauth IP throttle E2E", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async () => {
    await resetAllStubsAndBreakers();
  });

  test.afterAll(async () => {
    await resetAllStubsAndBreakers();
  });

  test("throttles unauthenticated requests at 30 req/min/IP while keeping /api/health unthrottled at 200", async ({
    request,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const dedicatedIp = "198.51.100.77";

    for (let i = 0; i < 30; i += 1) {
      const res = await request.get(`${baseUrl}/api/me`, {
        maxRedirects: 0,
        headers: { "x-forwarded-for": dedicatedIp },
      });
      expect(res.status()).toBe(401);
    }

    const throttled = await request.get(`${baseUrl}/api/me`, {
      maxRedirects: 0,
      headers: { "x-forwarded-for": dedicatedIp },
    });
    expect(throttled.status()).toBe(429);
    expect(Number(throttled.headers()["retry-after"])).toBeGreaterThan(0);
    expect(throttled.headers()["content-type"]).toContain("application/json");

    // /api/health remains 200 even after the IP is throttled.
    for (let i = 0; i < 5; i += 1) {
      const health = await request.get(`${baseUrl}/api/health`, {
        headers: { "x-forwarded-for": dedicatedIp },
      });
      expect(health.status()).toBe(200);
    }
  });

  test("renders calm refund, 409 lease, 402 billing latch (0 retries + operator reset), and 503 budget banners in TutorChat", async ({
    browser,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const learnerCtx = await browser.newContext();
    const operatorCtx = await browser.newContext();

    try {
      await seedAuthCookie(learnerCtx, {
        workosUserId: "user_e2e_quota_banners",
        email: "quota-banners@example.com",
        emailVerified: true,
      });
      await seedAuthCookie(operatorCtx, {
        workosUserId: "user_e2e_operator",
        email: "operator@example.com",
        emailVerified: true,
      });

      const page = await learnerCtx.newPage();
      await page.goto(`${baseUrl}/learn/lesson-1-1`);
      await page.getByTestId("tutor-toggle").click();

      // 1. Empty length truncation renders calm refunded message + Retry button.
      await page.getByTestId("tutor-input").fill("Trigger [[trigger-length-empty]]");
      await page.getByTestId("tutor-send").click();
      await expect(page.getByTestId("tutor-quota-banner")).toContainText(/refunded/i);
      await expect(page.getByTestId("tutor-retry")).toBeVisible();

      // 2. Active stream lease returns 409 + Retry-After: 5 on overlapping POST.
      await page.getByTestId("tutor-input").fill("Run [[slow-stream]]");
      await page.getByTestId("tutor-send").click();
      await expect(page.getByTestId("tutor-stop")).toBeVisible();
      const overlap = await learnerCtx.request.post(`${baseUrl}/api/tutor/messages`, {
        data: {
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          message: "Overlapping stream attempt",
        },
      });
      expect(overlap.status()).toBe(409);
      expect(overlap.headers()["retry-after"]).toBe("5");
      expect(await overlap.json()).toMatchObject({ error: "active_stream_exists" });
      await page.getByTestId("tutor-stop").click();
      await expect(page.getByTestId("tutor-stop")).toHaveCount(0);

      // Wait briefly for stream abort cleanup to release lease.
      await expect
        .poll(async () => {
          const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
          await client.connect();
          try {
            const res = await client.query(
              "SELECT COUNT(*)::text AS count FROM learner_active_streams",
            );
            return res.rows[0]?.count;
          } finally {
            await client.end();
          }
        })
        .toBe("0");

      // 3. LithosAI 402 billing latch: 0 retries, calm offline banner, non-operator 403, operator 200 reset!
      await fetch(`${getLithosDebugUrl()}/__debug/reset`, { method: "POST" });
      await setAllStubModes("error_402", "ok", "ok");

      await page.getByTestId("tutor-input").fill("Trigger billing latch");
      await page.getByTestId("tutor-send").click();
      const latchBanner = page.getByTestId("ai-status-banner");
      await expect(latchBanner).toBeVisible();
      await expect(latchBanner).toHaveAttribute("data-ai-code", "lithosai_billing_latched");
      expect(await latchBanner.textContent()).not.toMatch(/\b(402|503|429|409)\b/);

      const stubState = (await (await fetch(`${getLithosDebugUrl()}/__debug/state`)).json()) as {
        requests: unknown[];
      };
      expect(stubState.requests).toHaveLength(1); // STRICTLY 0 retries on 402!

      // Non-operator Learner cannot reset breaker.
      const nonOpReset = await learnerCtx.request.post(
        `${baseUrl}/api/admin/circuit-breakers/reset`,
        { data: { breakerKey: "lithosai_billing_402" } },
      );
      expect(nonOpReset.status()).toBe(403);

      // Operator resets the latch cleanly.
      const opReset = await operatorCtx.request.post(
        `${baseUrl}/api/admin/circuit-breakers/reset`,
        { data: { breakerKey: "lithosai_billing_402" } },
      );
      expect(opReset.status()).toBe(200);

      // 4. Global daily budget breaker open ($25/day) -> 503 + Retry-After + calm 00:00 UTC banner on reload!
      const todayUtc = new Date().toISOString().slice(0, 10);
      const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
      await client.connect();
      try {
        await client.query(
          `INSERT INTO global_daily_ai_spend (utc_date, lithosai_microusd, parallel_microusd, total_microusd)
           VALUES ($1, 25000000, 0, 25000000)
           ON CONFLICT (utc_date) DO UPDATE SET lithosai_microusd = 25000000, total_microusd = 25000000`,
          [todayUtc],
        );
        await client.query(
          `UPDATE system_circuit_breakers SET state = 'open', meta = $1::jsonb WHERE breaker_key = 'global_ai_daily'`,
          [JSON.stringify({ utcDate: todayUtc })],
        );
      } finally {
        await client.end();
      }

      const api503 = await learnerCtx.request.post(`${baseUrl}/api/tutor/messages`, {
        data: {
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          message: "Blocked by daily budget",
        },
      });
      expect(api503.status()).toBe(503);
      expect(Number(api503.headers()["retry-after"])).toBeGreaterThan(0);

      await page.reload();
      await page.getByTestId("tutor-toggle").click();
      const budgetBanner = page.getByTestId("ai-status-banner");
      await expect(budgetBanner).toBeVisible();
      await expect(budgetBanner).toHaveAttribute("data-ai-code", "global_ai_budget_exhausted");
      await expect(budgetBanner).toContainText("00:00 UTC");
      await expect(budgetBanner).toContainText("Lessons");
      await expect(budgetBanner).toContainText("Learner Memory");
      expect(await budgetBanner.textContent()).not.toMatch(/\b(503|429|409|402)\b/);
    } finally {
      await learnerCtx.close();
      await operatorCtx.close();
    }
  });

  test("keeps Lessons, Widgets, Tests, Scenario Drills, Mock Exams, FSRS-7 updates, and /memory 100% functional during simultaneous LithosAI + Parallel + TEI outages and open breaker", async ({
    page,
    context,
    request,
  }) => {
    test.setTimeout(120_000);
    const baseUrl = getE2EBaseUrl();
    const workosUserId = "user_e2e_outage_invariant";

    // Simulate TOTAL AI/Search/Embedding outage + open global daily budget breaker!
    await setAllStubModes("error_500", "error_500", "error_500");
    const todayUtc = new Date().toISOString().slice(0, 10);
    const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
    await client.connect();
    try {
      await client.query(
        `INSERT INTO global_daily_ai_spend (utc_date, lithosai_microusd, parallel_microusd, total_microusd)
         VALUES ($1, 26000000, 0, 26000000)
         ON CONFLICT (utc_date) DO UPDATE SET lithosai_microusd = 26000000, total_microusd = 26000000`,
        [todayUtc],
      );
      await client.query(
        `UPDATE system_circuit_breakers SET state = 'open', meta = $1::jsonb WHERE breaker_key = 'global_ai_daily'`,
        [JSON.stringify({ utcDate: todayUtc })],
      );
    } finally {
      await client.end();
    }

    await seedAuthCookie(context, {
      workosUserId,
      email: "outage-invariant@example.com",
      emailVerified: true,
    });

    // 1. /api/health stays 200 OK during full AI/search/TEI outage!
    const health = await request.get(`${baseUrl}/api/health`);
    expect(health.status()).toBe(200);
    expect(await health.json()).toMatchObject({ status: "ok", database: "ok" });

    // 2. Lessons & Widgets work cleanly (including Simpler View & calm Tutor banner).
    await page.goto(`${baseUrl}/learn/lesson-1-1`);
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \/ \d+$/);
    await page.getByTestId("dont-understand").click();
    await expect(page.getByTestId("widget-simplified")).toBeVisible();
    await page.getByTestId("tutor-toggle").click();
    await expect(page.getByTestId("ai-status-banner")).toHaveAttribute(
      "data-ai-code",
      "global_ai_budget_exhausted",
    );

    // 3. Tests start, answer, submit, grade deterministically, and update FSRS-7 state in PG18!
    await page.goto(`${baseUrl}/learn/lesson-1-1/test`);
    await page.getByRole("button", { name: /begin test/i }).click();
    for (let position = 1; position <= 4; position += 1) {
      await page.getByRole("button", { name: `Question ${position}`, exact: true }).click();
      await page.getByTestId("question-pane").getByRole("radio").first().check();
    }
    await page.getByRole("button", { name: /submit test/i }).click();
    await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();

    const fsrsClient = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
    await fsrsClient.connect();
    try {
      const conceptRows = await fsrsClient.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM learner_concept_state s
         JOIN learners l ON l.learner_id = s.learner_id
         WHERE l.workos_user_id = $1`,
        [workosUserId],
      );
      expect(Number(conceptRows.rows[0]?.count ?? "0")).toBeGreaterThan(0);
    } finally {
      await fsrsClient.end();
    }

    // 4. Scenario Drills work cleanly (launch 5-item quick drill, answer Q1, see distractor rationale).
    await page.goto(`${baseUrl}/drills`);
    await page.getByTestId("drill-mode-quick_5").click();
    await page.getByTestId("focus-kind-scenario").click();
    await page.getByTestId("scenario-filter-S4").click();
    await page.getByTestId("launch-drill").click();
    await expect(page).toHaveURL(/\/drills\/[0-9a-f-]{36}$/);
    await page.getByTestId("question-pane").getByRole("radio").first().check();
    await page.getByTestId("submit-drill-answer").click();
    await expect(page.getByTestId("drill-item-debrief")).toBeVisible();

    // 5. Mock Exams work cleanly (start Strict Mock, answer Q1, save, and submit).
    await page.goto(`${baseUrl}/mocks`);
    await page.getByTestId("start-strict-mock-button").click();
    await page.waitForURL(/\/mocks\/[0-9a-f-]+$/);
    const mockId = page.url().split("/").at(-1) ?? "";
    const patchDone = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/mocks/sessions/${mockId}/items/1`) &&
        res.request().method() === "PATCH" &&
        res.status() === 200,
    );
    await expect(page.getByTestId("mock-question-pane")).toContainText("Question 1 of 60");
    await page.getByTestId("mock-question-pane").getByRole("radio").first().check();
    await patchDone;
    const submitMockRes = await context.request.post(
      `${baseUrl}/api/mocks/sessions/${mockId}/submit`,
    );
    expect(submitMockRes.status()).toBe(200);
    await page.reload();
    await expect(page.getByTestId("mock-exam-report")).toBeVisible();

    // 6. /memory Learner Memory view loads cleanly with 5 Exam Domain cards & updated concepts!
    await page.goto(`${baseUrl}/memory`);
    await expect(page.getByTestId("memory-view")).toBeVisible();
    await expect(page.locator('[data-testid^="domain-card-"]')).toHaveCount(5);
  });
});
