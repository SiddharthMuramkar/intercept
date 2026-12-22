import fs from "node:fs";
import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const TOPIC_6_LESSONS = [
  "lesson-6-1",
  "lesson-6-2",
  "lesson-6-3",
  "lesson-6-4",
  "lesson-6-5",
  "lesson-6-6",
] as const;

const FORBIDDEN_FIELDS = [
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "correctOption",
];

function keyFingerprints(lessonFile: string): string[] {
  const fullPath = path.resolve(
    process.cwd(),
    `src/curriculum/keys/tests/topic-6-exam-scenarios/${lessonFile}`,
  );
  const source = fs.readFileSync(fullPath, "utf8");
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

async function runZeroSampleScenarioTestFlow(
  page: Page,
  context: import("@playwright/test").BrowserContext,
  opts: {
    userId: string;
    email: string;
    lessonId: "lesson-6-4" | "lesson-6-6";
    keyFile: "lesson-6-4.ts" | "lesson-6-6.ts";
    widgetTestId: string;
    noteId: string;
  },
) {
  const fingerprints = keyFingerprints(opts.keyFile);
  const collector = collectBodies(page);
  const baseUrl = getE2EBaseUrl();

  await seedAuthCookie(context, {
    workosUserId: opts.userId,
    email: opts.email,
    emailVerified: true,
  });

  await page.goto(`${baseUrl}/learn/${opts.lessonId}`);
  await expect(page.getByTestId(opts.widgetTestId)).toBeVisible();
  await expect(page.getByTestId(`runtime-note-${opts.noteId}`)).toBeVisible();

  await page.getByTestId("skip-to-test").click();
  await expect(page).toHaveURL(new RegExp(`/learn/${opts.lessonId}/test$`));
  await page.getByRole("button", { name: /begin test/i }).click();
  await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();
  await expect(page.getByTestId("question-pane").getByRole("radio")).toHaveCount(4);

  // Tutor stays locked during active attempt
  await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
  await expect(page.getByTestId("tutor-locked")).toBeVisible();

  // Pre-submission DOM and HTTP leak check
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
    expect(body.text).not.toMatch(/rationale|\bMIS-[A-Z]+-\d{2}\b/);
  }

  // Answer all 4 cross-domain Test items and submit
  for (let position = 1; position <= 4; position += 1) {
    await page.getByRole("button", { name: `Question ${position}`, exact: true }).click();
    await page.getByTestId("question-pane").getByRole("radio").first().check();
  }
  await expect(page.getByTestId("progress")).toHaveText("4 / 4 answered");
  await page.getByRole("button", { name: /submit test/i }).click();

  // Post-submission debrief: A-D reveal and Tutor unlock
  await expect(page.getByTestId("test-debrief")).toBeVisible();
  await expect(page.getByTestId("score")).toContainText("/ 4");
  const debriefText = await page.getByTestId("test-debrief").innerText();
  expect(debriefText).toContain("Incorrect (DA-");
  expect(debriefText).toContain("Correct:");
  await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();
  await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");

  // Deep-link back to the parent Lesson Widget
  await page.getByRole("link", { name: /review in the lesson widget/i }).click();
  await expect(page).toHaveURL(new RegExp(`/learn/${opts.lessonId}\\?from=test#lesson-widget$`));
  await expect(page.getByTestId(opts.widgetTestId)).toBeVisible();
  await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
}

test.describe("Topic 6 (The 6 Production Exam Scenarios) synthesis Lessons & zero-sample Test flows", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("shows all 6 verified Topic 6 Lessons and verifies Break/Fix transitions across all 6 scenario Widgets", async ({
    page,
    context,
  }) => {
    const baseUrl = getE2EBaseUrl();
    await seedAuthCookie(context, {
      workosUserId: "e2e-topic6-lessons",
      email: "topic6@intercept.local",
      emailVerified: true,
    });

    await page.goto(`${baseUrl}/topics/topic-6-exam-scenarios`);
    for (const lessonId of TOPIC_6_LESSONS) {
      await expect(page.getByTestId(`lesson-verified-badge-${lessonId}`)).toContainText(
        "Verified · 4 Test items",
      );
      await expect(page.getByTestId(`open-lesson-${lessonId}`)).toBeVisible();
    }

    // Lesson 6.1 — S1 (hook-lifecycle-sandbox)
    await page.getByTestId("open-lesson-lesson-6-1").click();
    await expect(page).toHaveURL(/\/learn\/lesson-6-1$/);
    await expect(page.getByTestId("precedence-trace")).toBeVisible();
    await page.getByTestId("widget-ref-node-node_pre_tool_use").first().click();
    await expect(page.getByTestId("node-node_pre_tool_use")).toHaveAttribute(
      "data-highlighted",
      "true",
    );
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 6.2 — S2 (claude-config-cascade)
    await page.goto(`${baseUrl}/learn/lesson-6-2`);
    await expect(page.getByTestId("config-cascade-tiers")).toBeVisible();
    await expect(page.getByTestId("widget-runtime-notes")).toContainText("RN-602");
    await page.getByTestId("widget-ref-node-node_project").first().click();
    await expect(page.getByTestId("node-node_project")).toHaveAttribute("data-highlighted", "true");
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 6.3 — S3 (orchestration-graph-lab)
    await page.goto(`${baseUrl}/learn/lesson-6-3`);
    await expect(page.getByTestId("graph-nodes")).toBeVisible();
    await page.getByTestId("widget-ref-node-node_coordinator").first().click();
    await expect(page.getByTestId("node-node_coordinator")).toHaveAttribute(
      "data-highlighted",
      "true",
    );
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 6.4 — S4 zero-sample deep dive (mcp-protocol-inspector)
    await page.goto(`${baseUrl}/learn/lesson-6-4`);
    await expect(page.getByTestId("mcp-protocol-inspector")).toBeVisible();
    await expect(page.getByTestId("runtime-note-RN-604")).toBeVisible();
    await expect(page.getByTestId("runtime-note-RN-605")).toBeVisible();
    await page.getByTestId("widget-ref-node-node_scope").first().click();
    await expect(page.getByTestId("node-node_scope")).toHaveAttribute("data-focused", "true");
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 6.5 — S5 (ci-pipeline-simulator)
    await page.goto(`${baseUrl}/learn/lesson-6-5`);
    await expect(page.getByTestId("ci-command-preview")).toBeVisible();
    await expect(page.getByTestId("ci-command-preview")).toContainText("--max-turns 12");
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    // Lesson 6.6 — S6 zero-sample deep dive (schema-retry-pipeline)
    await page.goto(`${baseUrl}/learn/lesson-6-6`);
    await expect(page.getByTestId("schema-retry-pipeline")).toBeVisible();
    await expect(page.getByTestId("runtime-note-RN-607")).toBeVisible();
    await expect(page.getByTestId("runtime-note-RN-608")).toBeVisible();
    await page.getByTestId("doc-ambiguous_surcharge").click();
    await page.getByTestId("preset-broken").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
  });

  test("Scenario 4 (Lesson 6.4) runs live Lesson -> Test flow with Tutor lock, zero leak, A-D reveal, and deep-link back", async ({
    page,
    context,
  }) => {
    await runZeroSampleScenarioTestFlow(page, context, {
      userId: "e2e-topic6-s4-flow",
      email: "topic6-s4@intercept.local",
      lessonId: "lesson-6-4",
      keyFile: "lesson-6-4.ts",
      widgetTestId: "mcp-protocol-inspector",
      noteId: "RN-604",
    });
  });

  test("Scenario 6 (Lesson 6.6) runs live Lesson -> Test flow with Tutor lock, zero leak, A-D reveal, and deep-link back", async ({
    page,
    context,
  }) => {
    await runZeroSampleScenarioTestFlow(page, context, {
      userId: "e2e-topic6-s6-flow",
      email: "topic6-s6@intercept.local",
      lessonId: "lesson-6-6",
      keyFile: "lesson-6-6.ts",
      widgetTestId: "schema-retry-pipeline",
      noteId: "RN-607",
    });
  });
});
