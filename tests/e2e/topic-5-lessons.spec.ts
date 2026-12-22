import { expect, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const TOPIC_5_LESSONS = [
  "lesson-5-1",
  "lesson-5-2",
  "lesson-5-3",
  "lesson-5-4",
  "lesson-5-5",
  "lesson-5-6",
] as const;

test.describe("Topic 5 (Context Management & Reliability) live Lesson flow", () => {
  test("shows all 6 verified Topic 5 Lessons synced from Postgres and renders both Widget engines live", async ({
    page,
    context,
  }) => {
    const baseUrl = getE2EBaseUrl();
    await seedAuthCookie(context, {
      workosUserId: "e2e-topic5-learner",
      email: "topic5@intercept.local",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/topics/topic-5-context-reliability`);
    for (const lessonId of TOPIC_5_LESSONS) {
      await expect(page.getByTestId(`lesson-verified-badge-${lessonId}`)).toContainText(
        "Verified · 4 Test items",
      );
      await expect(page.getByTestId(`open-lesson-${lessonId}`)).toBeVisible();
    }

    // Lesson 5.1 — context-window-budgeter (conversation variant + v1.2 additions)
    await page.getByTestId("open-lesson-lesson-5-1").click();
    await expect(page).toHaveURL(/\/learn\/lesson-5-1$/);
    await expect(page.getByTestId("token-stack-bar")).toBeVisible();
    await expect(page.getByTestId("widget-runtime-notes")).toBeVisible();

    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 5.2 — reliability-escalation-router (escalation variant)
    await page.goto(`${baseUrl}/learn/lesson-5-2`);
    await expect(page.getByTestId("routing-matrix")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Verify Lessons 5.3–5.6 render cleanly with Widget + Runtime Notes
    for (const lessonId of ["lesson-5-3", "lesson-5-4", "lesson-5-5", "lesson-5-6"] as const) {
      await page.goto(`${baseUrl}/learn/${lessonId}`);
      await expect(page.getByTestId("widget-full")).toBeVisible();
      await expect(page.getByTestId("breakfix-panel")).toBeVisible();
    }

    // Skip to Test link routes cleanly to /learn/lesson-5-6/test
    await page.getByTestId("skip-to-test").click();
    await expect(page).toHaveURL(/\/learn\/lesson-5-6\/test$/);
    await expect(page.getByTestId("test-placeholder")).toBeVisible();
  });
});
