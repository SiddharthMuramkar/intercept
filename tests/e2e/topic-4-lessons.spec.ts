import fs from "node:fs";
import path from "node:path";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const LESSON_45_KEY_FILE = path.resolve(
  process.cwd(),
  "src/curriculum/keys/tests/topic-4-prompt-structured-output/lesson-4-5.ts",
);
const FORBIDDEN_FIELDS = [
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "correctOption",
];

function keyFingerprints(keyFile: string): string[] {
  const source = fs.readFileSync(keyFile, "utf8");
  const literals = [...source.matchAll(/"((?:[^"\\]|\\.){70,})"/g)].map((m) => m[1] ?? "");
  const fingerprints = literals
    .map((literal) => literal.replace(/\\'/g, "'").slice(0, 48))
    .filter((snippet) => !snippet.startsWith("https://"));
  expect(fingerprints.length).toBeGreaterThanOrEqual(16);
  return fingerprints;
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

async function seedAndVisit(context: BrowserContext, page: Page, user: string, urlPath: string) {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_topic4_${user}`,
    email: `topic4-${user}@example.com`,
    emailVerified: true,
  });
  await page.goto(`${getE2EBaseUrl()}${urlPath}`);
}

test.describe("Topic 4 — Prompt Engineering & Structured Output live Lessons & Tests", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Lesson 4.1 renders prompt-output-comparator with lazy diff and Broken -> Reference Fix Break/Fix", async ({
    page,
    context,
  }) => {
    await seedAndVisit(context, page, "l41", "/learn/lesson-4-1");
    await expect(page.getByTestId("prompt-output-comparator")).toBeVisible();
    await page.waitForLoadState("networkidle");
    const brokenPreset = page.getByTestId("preset-broken");
    const refFixPreset = page.getByTestId("preset-reference_fix");
    await expect(brokenPreset).toBeEnabled();
    await expect(refFixPreset).toBeEnabled();
    await brokenPreset.click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await refFixPreset.click();
    await expect(refFixPreset).toHaveAttribute("aria-pressed", "true");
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

  test("Lesson 4.5 runs full live Lesson -> Test flow with Tutor lock, zero pre-submit leak, A-D reveal, and deep-link back to Widget", async ({
    page,
    context,
  }) => {
    const fingerprints = keyFingerprints(LESSON_45_KEY_FILE);
    const collector = collectBodies(page);

    await seedAndVisit(context, page, "l45_flow", "/learn/lesson-4-5");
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

    // Navigate to Lesson 4.5 Test and start attempt
    await page.getByTestId("skip-to-test").click();
    await expect(page).toHaveURL(/\/learn\/lesson-4-5\/test$/);
    await page.getByRole("button", { name: /begin test/i }).click();
    await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();
    await expect(page.getByTestId("question-pane").getByRole("radio")).toHaveCount(4);

    // Tutor is locked while attempt is active
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
    await expect(page.getByTestId("tutor-locked")).toBeVisible();

    // Pre-submission leak check across DOM and every response body
    const activeBodies = await collector.settled();
    const dom = await page.content();
    for (const haystack of [dom, ...activeBodies.map((b) => b.text)]) {
      for (const field of FORBIDDEN_FIELDS) {
        expect(haystack).not.toContain(field);
      }
      for (const snippet of fingerprints) {
        expect(haystack).not.toContain(snippet);
      }
    }
    const apiBodies = activeBodies.filter((b) => b.url.includes("/api/tests/attempts"));
    expect(apiBodies.length).toBeGreaterThan(0);
    for (const body of apiBodies) {
      expect(body.text).not.toMatch(/rationale|MIS-/i);
    }

    // Answer all 4 questions and submit
    for (let position = 1; position <= 4; position += 1) {
      await page.getByRole("button", { name: `Question ${position}`, exact: true }).click();
      await page.getByTestId("question-pane").getByRole("radio").first().check();
    }
    await expect(page.getByTestId("progress")).toHaveText("4 / 4 answered");
    await page.getByRole("button", { name: /submit test/i }).click();

    // Post-submission debrief: A-D rationales revealed & Tutor unlocked
    await expect(page.getByTestId("test-debrief")).toBeVisible();
    await expect(page.getByTestId("score")).toContainText("/ 4");
    const debriefText = await page.getByTestId("test-debrief").innerText();
    expect(debriefText).toContain("Incorrect (DA-");
    expect(debriefText).toContain("Correct:");
    await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");

    // Deep-link back to the parent Lesson Widget
    await page.getByRole("link", { name: /review in the lesson widget/i }).click();
    await expect(page).toHaveURL(/\/learn\/lesson-4-5\?from=test#lesson-widget$/);
    await expect(page.getByTestId("batch-vs-realtime-calculator")).toBeVisible();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
  });
});
