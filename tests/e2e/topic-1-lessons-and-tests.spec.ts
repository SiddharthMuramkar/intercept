import fs from "node:fs";
import path from "node:path";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const FORBIDDEN_FIELDS = [
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "correctOption",
];

function keyFingerprints(lessonFile: string): string[] {
  const fullPath = path.resolve(
    process.cwd(),
    `src/curriculum/keys/tests/topic-1-agentic-architecture/${lessonFile}`,
  );
  const source = fs.readFileSync(fullPath, "utf8");
  const literals = [...source.matchAll(/"((?:[^"\\]|\\.){70,})"/g)].map((m) => m[1] ?? "");
  return literals
    .map((literal) => literal.replace(/\\'/g, "'").slice(0, 48))
    .filter((snippet) => !snippet.startsWith("https://"));
}

async function signIn(context: BrowserContext, user: string) {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_t1_${user}`,
    email: `t1-${user}@example.com`,
    emailVerified: true,
  });
}

async function runLessonToTestFlow(
  page: Page,
  context: BrowserContext,
  options: {
    user: string;
    lessonId: string;
    keyFile: string;
    refNodeId: string;
    brokenStatus: string;
    fixedStatus: string;
    runtimeNoteId?: string;
    expectFlowCanvas?: boolean;
  },
) {
  await signIn(context, options.user);
  const base = getE2EBaseUrl();
  const fingerprints = keyFingerprints(options.keyFile);

  await page.goto(`${base}/learn/${options.lessonId}`);
  await expect(page.getByTestId("lesson-workspace")).toBeVisible();
  await expect(page.getByTestId("widget-full")).toBeVisible();

  if (options.expectFlowCanvas) {
    await expect(page.getByTestId("orchestration-flow-canvas")).toBeVisible();
  }

  // Click <WidgetRef> pill -> highlights matching Widget node
  await page.getByTestId(`widget-ref-node-${options.refNodeId}`).first().click();
  await expect(page.getByTestId(`node-${options.refNodeId}`)).toHaveAttribute(
    "data-highlighted",
    "true",
  );

  // Break/Fix transitions cleanly
  await page.getByTestId("preset-broken").click();
  await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
  await expect(page.getByTestId("consequence-readout")).toHaveAttribute(
    "data-status",
    options.brokenStatus,
  );
  await page.getByTestId("preset-reference_fix").click();
  await expect(page.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
  await expect(page.getByTestId("consequence-readout")).toHaveAttribute(
    "data-status",
    options.fixedStatus,
  );

  if (options.runtimeNoteId) {
    const note = page.getByTestId(`runtime-note-${options.runtimeNoteId}`);
    await note.scrollIntoViewIfNeeded();
    await expect(note).toBeVisible();
  }

  // Navigate to Test via Skip to Test
  const bodies: string[] = [];
  const pending: Promise<void>[] = [];
  const listener = (response: import("@playwright/test").Response) => {
    if (!response.url().startsWith(base)) return;
    pending.push(
      response
        .text()
        .then((t) => {
          bodies.push(t);
        })
        .catch(() => undefined),
    );
  };
  page.on("response", listener);

  await page.getByTestId("skip-to-test").click();
  await expect(page).toHaveURL(new RegExp(`/learn/${options.lessonId}/test$`));
  await page.getByRole("button", { name: /begin test/i }).click();
  await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();
  await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");

  // Pre-submit leak check across DOM + response bodies
  await Promise.all(pending);
  page.off("response", listener);
  const dom = await page.content();
  for (const haystack of [dom, ...bodies]) {
    for (const field of FORBIDDEN_FIELDS) {
      expect(haystack).not.toContain(field);
    }
    for (const snippet of fingerprints) {
      expect(haystack).not.toContain(snippet);
    }
  }

  // Answer all 4 questions and submit
  for (let pos = 1; pos <= 4; pos += 1) {
    await page.getByRole("button", { name: `Question ${pos}`, exact: true }).click();
    await page.getByTestId("question-pane").getByRole("radio").first().check();
  }
  await page.getByRole("button", { name: /submit test/i }).click();

  // Debrief reveals A–D rationales and unlocks Tutor + deep-link back to Widget
  await expect(page.getByTestId("test-debrief")).toBeVisible();
  await expect(page.getByTestId("score")).toContainText("/ 4");
  const debrief = await page.getByTestId("test-debrief").innerText();
  expect(debrief).toContain("Incorrect (DA-");
  await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");

  await page.getByRole("link", { name: /review in the lesson widget/i }).click();
  await expect(page).toHaveURL(new RegExp(`/learn/${options.lessonId}\\?from=test#lesson-widget$`));
  await expect(page.getByTestId("pane-widget")).toBeVisible();
}

test.describe("Topic 1 Lessons & Tests (new Widget engines)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Lesson 1.3 (orchestration-graph-lab + ReactFlow + RN-18 Task/Agent note) flows cleanly into its Test and back", async ({
    page,
    context,
  }) => {
    await runLessonToTestFlow(page, context, {
      user: "lesson13",
      lessonId: "lesson-1-3",
      keyFile: "lesson-1-3.ts",
      refNodeId: "node_sub_patents",
      brokenStatus: "missing_spawn_tool",
      fixedStatus: "healthy",
      runtimeNoteId: "RN-18",
      expectFlowCanvas: true,
    });
    await expect(page.getByTestId("runtime-note-RN-18")).toContainText("Agent");
  });

  test("Lesson 1.5 (hook-lifecycle-sandbox + precedence trace) flows cleanly into its Test and back", async ({
    page,
    context,
  }) => {
    await runLessonToTestFlow(page, context, {
      user: "lesson15",
      lessonId: "lesson-1-5",
      keyFile: "lesson-1-5.ts",
      refNodeId: "node_pre_tool_use",
      brokenStatus: "side_effect_leaked",
      fixedStatus: "blocked_deterministically",
      runtimeNoteId: "RN-21",
    });
    await expect(page.getByTestId("precedence-trace")).toBeVisible();
  });
});
