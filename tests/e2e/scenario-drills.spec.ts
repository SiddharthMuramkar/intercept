import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const FORBIDDEN_FIELDS = [
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "correctOption",
];

async function signIn(context: BrowserContext, user: string) {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_drill_${user}`,
    email: `drill-${user}@example.com`,
    emailVerified: true,
  });
}

function collectBodies(page: Page) {
  const bodies: { url: string; text: string }[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", (response) => {
    const url = response.url();
    if (!url.startsWith(getE2EBaseUrl())) return;
    pending.push(
      response
        .text()
        .then((text) => {
          bodies.push({ url, text });
        })
        .catch(() => undefined),
    );
  });
  return {
    async settled() {
      await Promise.all(pending);
      return bodies;
    },
  };
}

test.describe("Scenario Drills (5-item Quick Review, 15-item Full Drill & Tutor Debrief)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("launches a scenario-filtered 5-item Quick Review, keeps pre-submit keys hidden, grades per item with A–D rationales, and unlocks post-answer Tutor coaching with zero Widget tools", async ({
    page,
    context,
  }) => {
    const stubDebugUrl = process.env.E2E_LITHOSAI_STUB_URL;
    if (stubDebugUrl) {
      await page.request.post(`${stubDebugUrl}/__debug/reset`);
    }

    await signIn(context, "quick");
    await page.goto(`${getE2EBaseUrl()}/`);
    await page.getByRole("link", { name: /^drills$/i }).click();
    await expect(page).toHaveURL(/\/drills$/);
    await expect(page.getByTestId("pool-isolation-notice")).toBeVisible();

    // Select 5-item Quick Review filtered dynamically to Exam Scenario S4.
    await page.getByTestId("drill-mode-quick_5").click();
    await page.getByTestId("focus-kind-scenario").click();
    const s4Btn = page.getByTestId("scenario-filter-S4");
    const s4Available = Number(await s4Btn.getAttribute("data-available-count"));
    expect(s4Available).toBeGreaterThanOrEqual(5);
    await s4Btn.click();

    const collector = collectBodies(page);
    await page.getByTestId("launch-drill").click();
    await expect(page).toHaveURL(/\/drills\/[0-9a-f-]{36}$/);
    const drillUrl = page.url();
    const drillId = drillUrl.split("/").pop() ?? "";

    // Split-pane layout & Tutor locked before submission.
    await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();
    await expect(page.getByTestId("exam-scenario-pane")).toContainText("S4");
    const left = await page.getByTestId("exam-scenario-pane").boundingBox();
    const right = await page.getByTestId("question-pane").boundingBox();
    expect(left && right && left.x < right.x).toBe(true);
    await expect(page.getByTestId("question-pane").getByRole("radio")).toHaveCount(4);
    await expect(page.getByTestId("drill-progress")).toContainText("0 / 5 answered");
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
    await expect(page.getByTestId("tutor-locked")).toBeVisible();

    // Pre-submit leak check across DOM & network payloads.
    const activeBodies = await collector.settled();
    const dom = await page.content();
    for (const haystack of [dom, ...activeBodies.map((b) => b.text)]) {
      for (const field of FORBIDDEN_FIELDS) {
        expect(haystack).not.toContain(field);
      }
    }
    const drillApiRes = await context.request.get(`${getE2EBaseUrl()}/api/drills/${drillId}`);
    expect(drillApiRes.status()).toBe(200);
    const drillJsonText = await drillApiRes.text();
    expect(drillJsonText).not.toMatch(/rationale|MIS-|correctOption/i);
    const drillPayload = JSON.parse(drillJsonText) as {
      items: Array<{ itemId: string; scenarioId: string }>;
    };
    expect(drillPayload.items).toHaveLength(5);
    expect(drillPayload.items.every((i) => i.itemId.startsWith("item-drill-"))).toBe(true);
    expect(drillPayload.items.every((i) => i.scenarioId === "S4")).toBe(true);

    // Server refuses Tutor debrief on unanswered item 1 (fail-closed 409).
    const firstItemId = drillPayload.items[0]?.itemId ?? "";
    const lockedTutorRes = await context.request.post(`${getE2EBaseUrl()}/api/tutor/messages`, {
      data: {
        scopeType: "drill_debrief",
        drillId,
        itemId: firstItemId,
        message: "Give me a hint before I answer.",
      },
    });
    expect(lockedTutorRes.status()).toBe(409);

    // Submit Question 1 -> immediate A–D distractor rationale reveal + unlocked Tutor debrief.
    await page.getByTestId("question-pane").getByRole("radio").first().check();
    await page.getByTestId("submit-drill-answer").click();

    await expect(page.getByTestId("drill-item-debrief")).toBeVisible();
    await expect(page.getByTestId("drill-item-debrief").locator("li[data-correct]")).toHaveCount(4);
    await expect(page.getByTestId("drill-fsrs-rating")).toBeVisible();
    await expect(page.getByTestId("drill-memory-summary")).toContainText("→");
    await expect(page.getByTestId("drill-progress")).toContainText("1 / 5 answered");
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
    await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();

    // Ask the Tutor in post-answer debrief mode against the hermetic LithosAI stub.
    await page.getByTestId("tutor-input").fill("Walk me through why the distractors fail.");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText("Exam Canon (CCAR-F v1.2)");
    expect(await page.content()).not.toContain("E2E_REASONING_TURN_");

    if (stubDebugUrl) {
      const stubStateRes = await page.request.get(`${stubDebugUrl}/__debug/state`);
      const stubState = (await stubStateRes.json()) as {
        requests: Array<{ body: { tools?: unknown[] } }>;
      };
      expect(stubState.requests.length).toBeGreaterThanOrEqual(1);
      for (const req of stubState.requests) {
        const toolNames = ((req.body.tools ?? []) as Array<{ function?: { name?: string } }>).map(
          (t) => t.function?.name,
        );
        expect(toolNames).toEqual(["search_official_docs", "read_doc_page"]);
        expect(toolNames.some((n) => n?.startsWith("widget_"))).toBe(false);
      }
    }

    // Moving to unanswered Question 2 locks the Tutor again!
    await page.getByRole("button", { name: "Question 2", exact: true }).click();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
    await expect(page.getByTestId("tutor-locked")).toBeVisible();
  });

  test("launches a 15-item Full Scenario Drill with optional 30-minute pace timer and supports weak Exam Domain filtering with strict pool isolation", async ({
    page,
    context,
  }) => {
    await signIn(context, "full");
    await page.goto(`${getE2EBaseUrl()}/drills`);

    // 15-item Full Scenario Drill with optional 30-minute pace timer enabled.
    await page.getByTestId("drill-mode-full_15").click();
    await page.getByTestId("pace-timer-toggle").check();
    await page.getByTestId("focus-kind-all").click();
    await page.getByTestId("launch-drill").click();
    await expect(page).toHaveURL(/\/drills\/[0-9a-f-]{36}$/);

    const fullDrillId = page.url().split("/").pop() ?? "";
    await expect(page.getByTestId("drill-progress")).toContainText("0 / 15 answered");
    await expect(page.getByTestId("drill-pace-timer")).toBeVisible();
    await expect(page.getByTestId("drill-pace-timer")).toContainText("Pace timer (optional)");
    await expect(page.getByTestId("drill-pace-timer")).toHaveAttribute("data-expired", "false");

    const fullPayload = (await (
      await context.request.get(`${getE2EBaseUrl()}/api/drills/${fullDrillId}`)
    ).json()) as {
      paceTimerSeconds: number | null;
      itemCount: number;
      items: Array<{ itemId: string }>;
    };
    expect(fullPayload.paceTimerSeconds).toBe(1800);
    expect(fullPayload.itemCount).toBe(15);
    expect(fullPayload.items.every((i) => i.itemId.startsWith("item-drill-"))).toBe(true);
    expect(fullPayload.items.some((i) => i.itemId.startsWith("item-test-"))).toBe(false);
    expect(fullPayload.items.some((i) => i.itemId.startsWith("item-mock-"))).toBe(false);

    // Dynamic Weak Exam Domain filter (selects first domain button with >= 1 available item).
    await page.goto(`${getE2EBaseUrl()}/drills`);
    await page.getByTestId("drill-mode-quick_5").click();
    await page.getByTestId("focus-kind-domain").click();
    const domainButtons = page.locator('[data-testid^="domain-filter-"]');
    const count = await domainButtons.count();
    expect(count).toBe(5);

    let chosenCount = 0;
    for (let i = 0; i < count; i += 1) {
      const btn = domainButtons.nth(i);
      const avail = Number(await btn.getAttribute("data-available-count"));
      if (avail > 0) {
        chosenCount = avail;
        await btn.click();
        break;
      }
    }
    expect(chosenCount).toBeGreaterThan(0);

    await page.getByTestId("launch-drill").click();
    await expect(page).toHaveURL(/\/drills\/[0-9a-f-]{36}$/);
    const domainDrillId = page.url().split("/").pop() ?? "";
    const domainPayload = (await (
      await context.request.get(`${getE2EBaseUrl()}/api/drills/${domainDrillId}`)
    ).json()) as { itemCount: number; items: Array<{ itemId: string }> };
    expect(domainPayload.itemCount).toBe(Math.min(5, chosenCount));
    expect(domainPayload.items.every((i) => i.itemId.startsWith("item-drill-"))).toBe(true);
  });

  test("rejects unauthenticated drill API calls with 401 JSON and isolates drills across Learners", async ({
    browser,
    page,
    context,
  }) => {
    const metaUnauth = await page.request.get(`${getE2EBaseUrl()}/api/drills/meta`, {
      maxRedirects: 0,
    });
    expect(metaUnauth.status()).toBe(401);
    expect(metaUnauth.headers()["content-type"]).toContain("application/json");

    const startUnauth = await page.request.post(`${getE2EBaseUrl()}/api/drills`, {
      data: { mode: "quick_5" },
      maxRedirects: 0,
    });
    expect(startUnauth.status()).toBe(401);

    await signIn(context, "owner");
    const createdRes = await context.request.post(`${getE2EBaseUrl()}/api/drills`, {
      data: { mode: "quick_5", filterScenario: "S6" },
    });
    expect(createdRes.status()).toBe(200);
    const { drillId } = (await createdRes.json()) as { drillId: string };

    const intruderContext = await browser.newContext();
    await signIn(intruderContext, "intruder");
    const intruderRes = await intruderContext.request.get(
      `${getE2EBaseUrl()}/api/drills/${drillId}`,
    );
    expect(intruderRes.status()).toBe(404);
    await intruderContext.close();
  });
});
