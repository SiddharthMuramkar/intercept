import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const TOPIC_5_LESSONS = [
  "lesson-5-1",
  "lesson-5-2",
  "lesson-5-3",
  "lesson-5-4",
  "lesson-5-5",
  "lesson-5-6",
] as const;

const LESSON_51_KEY_FILE = path.resolve(
  process.cwd(),
  "src/curriculum/keys/tests/topic-5-context-reliability/lesson-5-1.ts",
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

test.describe("Topic 5 (Context Management & Reliability) live Lesson -> Test flow", () => {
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

    // Verify Lessons 5.3–5.6 render cleanly with Widget + Break/Fix panel
    for (const lessonId of ["lesson-5-3", "lesson-5-4", "lesson-5-5", "lesson-5-6"] as const) {
      await page.goto(`${baseUrl}/learn/${lessonId}`);
      await expect(page.getByTestId("widget-full")).toBeVisible();
      await expect(page.getByTestId("breakfix-panel")).toBeVisible();
    }
  });

  test("Lesson 5.1 runs full live Lesson -> Test flow with Tutor lock, zero pre-submit leak, A-D reveal, and deep-link back to Widget", async ({
    page,
    context,
  }) => {
    const fingerprints = keyFingerprints(LESSON_51_KEY_FILE);
    const collector = collectBodies(page);
    const baseUrl = getE2EBaseUrl();

    await seedAuthCookie(context, {
      workosUserId: "e2e-topic5-test-flow",
      email: "topic5-test@intercept.local",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/learn/lesson-5-1`);
    await expect(page.getByTestId("token-stack-bar")).toBeVisible();

    // Navigate to Lesson 5.1 Test and start attempt
    await page.getByTestId("skip-to-test").click();
    await expect(page).toHaveURL(/\/learn\/lesson-5-1\/test$/);
    await page.getByRole("button", { name: /begin test/i }).click();
    await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();
    await expect(page.getByTestId("question-pane").getByRole("radio")).toHaveCount(4);

    // Tutor stays locked while attempt is active
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
    await expect(page.getByTestId("tutor-locked")).toBeVisible();

    // Pre-submission leak check across DOM and every HTTP response body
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
    await expect(page).toHaveURL(/\/learn\/lesson-5-1\?from=test#lesson-widget$/);
    await expect(page.getByTestId("token-stack-bar")).toBeVisible();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
  });
});
