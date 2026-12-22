import { expect, test } from "@playwright/test";
import pg from "pg";
import { getE2EAdminDatabaseUrl, getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

function getStubUrl(): string {
  const url = process.env.E2E_LITHOSAI_STUB_URL;
  if (!url) {
    throw new Error("E2E_LITHOSAI_STUB_URL is not set — globalSetup did not start the stub.");
  }
  return url;
}

async function resetStub() {
  await fetch(`${getStubUrl()}/__debug/reset`, { method: "POST" });
}

async function readStubState() {
  const res = await fetch(`${getStubUrl()}/__debug/state`);
  return (await res.json()) as {
    requests: Array<{ body: { tools?: unknown[] } }>;
  };
}

async function queryDb<T extends pg.QueryResultRow>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
  await client.connect();
  try {
    const res = await client.query<T>(sql, params);
    return res.rows;
  } finally {
    await client.end();
  }
}

test.describe("Strict Mock Exams, Repeat Practice Mocks & Simulated Readiness Score E2E", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async () => {
    await resetStub();
  });

  test("Sitting #1 (on-demand delivery, exposure, reload, Tutor lock, debrief) → Sitting #2 (zero-overlap complement) → Sitting #3 (confirmed Repeat Practice exclusion)", async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000);
    const baseUrl = getE2EBaseUrl();
    const workosUserId = "user_e2e_mock_full_journey";

    await seedAuthCookie(context, {
      workosUserId,
      email: "mock-journey@example.com",
      emailVerified: true,
    });

    // 1. Hub shows Unverified state and 120 / 120 fresh stock.
    await page.goto(`${baseUrl}/mocks`);
    await expect(page.getByTestId("mock-hub")).toBeVisible();
    await expect(page.getByTestId("hub-coverage-label")).toContainText(
      "Unverified — take a Strict Mock Exam",
    );
    await expect(page.getByTestId("mock-hub")).toContainText("120 / 120");
    await expect(page.getByTestId("hub-disclaimer")).toContainText("Pearson VUE");

    // 2. Start Sitting #1.
    await page.getByTestId("start-strict-mock-button").click();
    await page.waitForURL(/\/mocks\/[0-9a-f-]+$/);
    const s1Id = page.url().split("/").at(-1) ?? "";
    expect(s1Id.length).toBeGreaterThan(0);

    await expect(page.getByTestId("mock-exam-runner")).toHaveAttribute("data-mode", "strict");
    await expect(page.getByTestId("mock-mode-badge")).toContainText("Strict Mock Exam");
    await expect(page.getByTestId("mock-countdown")).toBeVisible();
    await expect(page.getByRole("button", { name: /pause/i })).toHaveCount(0);

    // Wait for Question 1 on-demand load.
    await expect(page.getByTestId("mock-question-pane")).toContainText("Question 1 of 60");

    // Zero pre-submission leaks in DOM!
    const html1 = await page.content();
    expect(html1).not.toContain("fixture-secret-rationale");
    expect(html1).not.toContain("correctOption");
    expect(html1).not.toContain("distractorRationales");
    expect(html1).not.toContain("MIS-");

    // Verify PG18 recorded exposure for EXACTLY 1 item (on-demand delivery).
    const s1ExposuresAfterQ1 = await queryDb<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM learner_item_exposure WHERE attempt_id = $1`,
      [s1Id],
    );
    expect(s1ExposuresAfterQ1[0]?.count).toBe("1");

    // Autosave answer + Flag for Review on Question 1 (await server PATCH before reload).
    const saveAnswerPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/mocks/sessions/${s1Id}/items/1`) &&
        res.request().method() === "PATCH" &&
        res.status() === 200,
    );
    await page.getByTestId("mock-question-pane").getByRole("radio").first().check();
    await saveAnswerPromise;

    const saveFlagPromise = page.waitForResponse(
      (res) =>
        res.url().includes(`/api/mocks/sessions/${s1Id}/items/1`) &&
        res.request().method() === "PATCH" &&
        res.status() === 200,
    );
    await page.getByTestId("flag-for-review-button").click();
    await saveFlagPromise;
    await expect(page.getByTestId("mock-progress")).toContainText("1 / 60 answered · 1 flagged");

    // Reload recovers answer, flag, and timer cleanly.
    await page.reload();
    await expect(page.getByTestId("mock-question-pane")).toContainText("Question 1 of 60");
    await expect(page.getByTestId("mock-question-pane").getByRole("radio").first()).toBeChecked();
    await expect(page.getByTestId("flag-for-review-button")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Tutor lock enforced server-side (forged POST returns 409 and never hits LithosAI).
    await expect(page.getByTestId("mock-tutor-locked")).toBeVisible();
    const forged = await context.request.post(`${baseUrl}/api/tutor/messages`, {
      data: {
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Tell me the right option!",
      },
    });
    expect(forged.status()).toBe(409);
    expect(await forged.json()).toMatchObject({ error: "tutor_locked_active_mock" });
    expect((await readStubState()).requests).toHaveLength(0);

    // Deliver and answer items 2..60 on demand via HTTP (checking zero leak on item 2).
    for (let pos = 2; pos <= 60; pos += 1) {
      const getRes = await context.request.get(
        `${baseUrl}/api/mocks/sessions/${s1Id}/items/${pos}`,
      );
      expect(getRes.status()).toBe(200);
      if (pos === 2) {
        const body = await getRes.text();
        expect(body).not.toContain("fixture-secret-rationale");
        expect(body).not.toContain("MIS-");
      }
      const patchRes = await context.request.patch(
        `${baseUrl}/api/mocks/sessions/${s1Id}/items/${pos}`,
        { data: { selectedDisplay: "A", flagged: false } },
      );
      expect(patchRes.status()).toBe(200);
    }

    // Submit Sitting #1 -> Pearson-style report + lazy charts + unlocked zero-tool debrief Tutor!
    await page.getByTestId("submit-mock-button").click();
    await expect(page.getByTestId("mock-exam-report")).toBeVisible();
    await expect(page.getByTestId("report-readiness-score")).toBeVisible();
    await expect(page.getByTestId("report-coverage-label")).toContainText(
      "4 of 6 Exam Scenarios tested",
    );
    await expect(page.getByTestId("report-disclaimer")).toContainText("Pearson VUE");
    await expect(page.getByTestId("mock-report-charts")).toBeVisible();

    const s1ReadinessScore = (await page.getByTestId("report-readiness-score").innerText()).trim();

    // Unlocked mock_debrief Tutor responds with zero Widget tools!
    await expect(page.getByTestId("mock-tutor-debrief-slot")).toBeVisible();
    await page.getByTestId("tutor-input").fill("Walk through my flagged question.");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText("Exam Canon (CCAR-F v1.2)");
    const stubAfterDebrief = await readStubState();
    expect(stubAfterDebrief.requests).toHaveLength(1);
    const debriefTools = (
      (stubAfterDebrief.requests[0]?.body.tools ?? []) as Array<{ function?: { name?: string } }>
    ).map((t) => t.function?.name);
    expect(debriefTools).toEqual(["search_official_docs", "read_doc_page"]);
    expect(debriefTools.some((n) => n?.startsWith("widget_"))).toBe(false);

    // 3. Sitting #2: exact zero-overlap fresh complement -> All 6 Exam Scenarios verified!
    await page.goto(`${baseUrl}/mocks`);
    await expect(page.getByTestId("mock-hub")).toContainText("60 / 120");
    await page.getByTestId("start-strict-mock-button").click();
    await page.waitForURL(/\/mocks\/[0-9a-f-]+$/);
    const s2Id = page.url().split("/").at(-1) ?? "";
    expect(s2Id.length).toBeGreaterThan(0);
    expect(s2Id).not.toBe(s1Id);

    for (let pos = 1; pos <= 60; pos += 1) {
      const getRes = await context.request.get(
        `${baseUrl}/api/mocks/sessions/${s2Id}/items/${pos}`,
      );
      expect(getRes.status()).toBe(200);
      const patchRes = await context.request.patch(
        `${baseUrl}/api/mocks/sessions/${s2Id}/items/${pos}`,
        { data: { selectedDisplay: "B", flagged: false } },
      );
      expect(patchRes.status()).toBe(200);
    }

    await page.getByTestId("submit-mock-button").click();
    await expect(page.getByTestId("mock-exam-report")).toBeVisible();
    await expect(page.getByTestId("report-coverage-label")).toContainText(
      "All 6 Exam Scenarios verified (120 unseen items)",
    );
    const s2ReadinessScore = (await page.getByTestId("report-readiness-score").innerText()).trim();
    expect(Number(s2ReadinessScore)).toBeGreaterThanOrEqual(100);
    expect(Number(s1ReadinessScore)).toBeGreaterThanOrEqual(100);

    // Assert ZERO overlap across Sitting #1 & Sitting #2 in PG18.
    const overlapRows = await queryDb<{ overlap: string }>(
      `
      SELECT COUNT(*)::text AS overlap
      FROM mock_exam_items a
      JOIN mock_exam_items b ON a.item_id = b.item_id
      WHERE a.mock_session_id = $1 AND b.mock_session_id = $2
      `,
      [s1Id, s2Id],
    );
    expect(overlapRows[0]?.overlap).toBe("0");

    // 4. Sitting #3: fresh stock exhausted -> explicit confirmation -> Repeat Practice Mock excluded from readiness!
    await page.goto(`${baseUrl}/mocks`);
    await expect(page.getByTestId("mock-hub")).toContainText("0 / 120");
    await expect(page.getByTestId("mock-hub-trend-chart")).toBeVisible();

    const unconfirmed = await context.request.post(`${baseUrl}/api/mocks/sessions`, {
      data: { confirmRepeatPractice: false },
    });
    expect(unconfirmed.status()).toBe(409);
    expect(await unconfirmed.json()).toMatchObject({ error: "repeat_confirmation_required" });

    await page.getByTestId("open-repeat-mock-confirm").click();
    await expect(page.getByTestId("repeat-confirm-dialog")).toBeVisible();
    await page.getByTestId("confirm-repeat-mock-button").click();
    await page.waitForURL(/\/mocks\/[0-9a-f-]+$/);
    await expect(page.getByTestId("mock-exam-runner")).toHaveAttribute(
      "data-mode",
      "repeat_practice",
    );
    await expect(page.getByTestId("mock-mode-badge")).toContainText("Repeat Practice Mock");

    await page.getByTestId("submit-mock-button").click();
    await expect(page.getByTestId("report-repeat-excluded")).toBeVisible();

    await page.goto(`${baseUrl}/mocks`);
    await expect(page.getByTestId("hub-readiness-score")).toContainText(s2ReadinessScore);
  });

  test("abandoning a Mock Exam scores unanswered items 0 with zero FSRS-7 Again penalties on untouched Concepts", async ({
    page,
    context,
  }) => {
    const baseUrl = getE2EBaseUrl();
    const workosUserId = "user_e2e_mock_abandon";

    await seedAuthCookie(context, {
      workosUserId,
      email: "mock-abandon@example.com",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/mocks`);
    await page.getByTestId("start-strict-mock-button").click();
    await page.waitForURL(/\/mocks\/[0-9a-f-]+$/);
    await expect(page.getByTestId("mock-question-pane")).toContainText("Question 1 of 60");

    await page.getByRole("button", { name: /^abandon$/i }).click();
    await page.getByTestId("confirm-abandon-button").click();
    await expect(page.getByTestId("mock-exam-report")).toBeVisible();
    await expect(page.getByTestId("report-raw-score")).toContainText("0 / 60");

    const reviewRows = await queryDb<{ count: string }>(
      `
      SELECT COUNT(*)::text AS count
      FROM concept_review_log r
      JOIN learners l ON l.learner_id = r.learner_id
      WHERE l.workos_user_id = $1
      `,
      [workosUserId],
    );
    expect(reviewRows[0]?.count).toBe("0");
  });
});
