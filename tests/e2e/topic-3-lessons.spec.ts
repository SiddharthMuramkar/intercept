import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const TOPIC_3_LESSONS = [
  "lesson-3-1",
  "lesson-3-2",
  "lesson-3-3",
  "lesson-3-4",
  "lesson-3-5",
  "lesson-3-6",
] as const;

const LESSON_36_KEY_FILE = path.resolve(
  process.cwd(),
  "src/curriculum/keys/tests/topic-3-claude-code-workflows/lesson-3-6.ts",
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

test.describe("Topic 3 (Claude Code Configuration & Workflows) live Lesson -> Test flow", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("shows all 6 verified Topic 3 Lessons and renders both new engines plus reused hook-lifecycle-sandbox", async ({
    page,
    context,
  }) => {
    const baseUrl = getE2EBaseUrl();
    await seedAuthCookie(context, {
      workosUserId: "e2e-topic3-learner",
      email: "topic3@intercept.local",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/topics/topic-3-claude-code-workflows`);
    for (const lessonId of TOPIC_3_LESSONS) {
      await expect(page.getByTestId(`lesson-verified-badge-${lessonId}`)).toContainText(
        "Verified · 4 Test items",
      );
      await expect(page.getByTestId(`open-lesson-${lessonId}`)).toBeVisible();
    }

    // Lesson 3.1 — claude-config-cascade (5-tier hierarchy + enforcement triad)
    await page.getByTestId("open-lesson-lesson-3-1").click();
    await expect(page).toHaveURL(/\/learn\/lesson-3-1$/);
    await expect(page.getByTestId("config-cascade-tiers")).toBeVisible();
    await expect(page.getByTestId("widget-runtime-notes")).toBeVisible();
    await page.getByTestId("widget-ref-node-node_project").first().click();
    await expect(page.getByTestId("node-node_project")).toHaveAttribute("data-highlighted", "true");
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 3.2 — skill collision panel & merged commands/skills Runtime Note
    await page.goto(`${baseUrl}/learn/lesson-3-2`);
    await expect(page.getByTestId("skill-collision-panel")).toBeVisible();
    await expect(page.getByTestId("widget-runtime-notes")).toContainText("RN-303");

    // Lesson 3.3 — .claude/rules/ glob match matrix
    await page.goto(`${baseUrl}/learn/lesson-3-3`);
    await expect(page.getByTestId("rules-glob-matrix")).toBeVisible();

    // Lesson 3.4 — Plan mode vs direct execution triage
    await page.goto(`${baseUrl}/learn/lesson-3-4`);
    await expect(page.getByTestId("config-cascade-tiers")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 3.5 — reused shared hook-lifecycle-sandbox (enforcement-triad mode)
    await page.goto(`${baseUrl}/learn/lesson-3-5`);
    await expect(page.getByTestId("precedence-trace")).toBeVisible();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await expect(page.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "probabilistic_bypass",
    );
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    await expect(page.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "blocked_deterministically",
    );

    // Lesson 3.6 — ci-pipeline-simulator (CLI + GitHub Action @v1 tabs + REVIEW.md)
    await page.goto(`${baseUrl}/learn/lesson-3-6`);
    await expect(page.getByTestId("ci-command-preview")).toBeVisible();
    await expect(page.getByTestId("ci-command-preview")).toContainText("--max-turns 10");
    await page.getByRole("button", { name: "GitHub Action @v1" }).click();
    await expect(page.getByTestId("ci-command-preview")).toContainText(
      "anthropics/claude-code-action@v1",
    );
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await expect(page.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "ci_hang_interactive",
    );
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    await expect(page.getByTestId("consequence-readout")).toHaveAttribute("data-status", "healthy");
  });

  test("Lesson 3.6 runs full live Lesson -> Test flow with Tutor lock, zero pre-submit leak, A-D reveal, and deep-link back to Widget", async ({
    page,
    context,
  }) => {
    const fingerprints = keyFingerprints(LESSON_36_KEY_FILE);
    const collector = collectBodies(page);
    const baseUrl = getE2EBaseUrl();

    await seedAuthCookie(context, {
      workosUserId: "e2e-topic3-test-flow",
      email: "topic3-test@intercept.local",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/learn/lesson-3-6`);
    await expect(page.getByTestId("ci-command-preview")).toBeVisible();

    // Navigate to Lesson 3.6 Test and start attempt
    await page.getByTestId("skip-to-test").click();
    await expect(page).toHaveURL(/\/learn\/lesson-3-6\/test$/);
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
    await expect(page).toHaveURL(/\/learn\/lesson-3-6\?from=test#lesson-widget$/);
    await expect(page.getByTestId("ci-command-preview")).toBeVisible();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
  });
});
