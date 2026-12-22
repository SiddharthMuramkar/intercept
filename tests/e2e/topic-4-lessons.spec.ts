import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

async function seedAndVisit(context: BrowserContext, page: Page, user: string, path: string) {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_topic4_${user}`,
    email: `topic4-${user}@example.com`,
    emailVerified: true,
  });
  await page.goto(`${getE2EBaseUrl()}${path}`);
}

test.describe("Topic 4 — Prompt Engineering & Structured Output live Lessons", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Lesson 4.1 renders prompt-output-comparator with lazy diff and Broken -> Reference Fix Break/Fix", async ({
    page,
    context,
  }) => {
    await seedAndVisit(context, page, "l41", "/learn/lesson-4-1");
    await expect(page.getByTestId("prompt-output-comparator")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    await expect(page.getByTestId("comparator-consequence")).toHaveAttribute(
      "data-status",
      "healthy",
    );
  });

  test("Lesson 4.3 renders schema-retry-pipeline with Runtime Notes and document switching", async ({
    page,
    context,
  }) => {
    await seedAndVisit(context, page, "l43", "/learn/lesson-4-3");
    await expect(page.getByTestId("schema-retry-pipeline")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    await page.getByTestId("doc-math_mismatch").click();
    await expect(page.getByTestId("schema-consequence")).toHaveAttribute(
      "data-status",
      "conflict_flagged",
    );
  });

  test("Lesson 4.5 renders batch-vs-realtime-calculator scoped to Task 4.5 trade-offs and Skip to Test works", async ({
    page,
    context,
  }) => {
    await seedAndVisit(context, page, "l45", "/learn/lesson-4-5");
    await expect(page.getByTestId("batch-vs-realtime-calculator")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await expect(page.getByTestId("batch-consequence")).toHaveAttribute(
      "data-status",
      "blocking_sla_violation",
    );
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    await expect(page.getByTestId("batch-consequence")).toHaveAttribute("data-status", "healthy");

    await page.getByTestId("skip-to-test").click();
    await expect(page).toHaveURL(/\/learn\/lesson-4-5\/test$/);
  });
});
