import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const LESSON_PATH = "/learn/lesson-1-1";

async function openLesson(context: BrowserContext, page: Page, user: string): Promise<string> {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_lesson_${user}`,
    email: `lesson-${user}@example.com`,
    emailVerified: true,
  });
  const url = `${getE2EBaseUrl()}${LESSON_PATH}`;
  await page.goto(url);
  await expect(page.getByTestId("lesson-workspace")).toBeVisible();
  return url;
}

async function paneRatio(page: Page): Promise<number> {
  const widget = await page.getByTestId("pane-widget").boundingBox();
  const lesson = await page.getByTestId("pane-lesson").boundingBox();
  if (!widget || !lesson) {
    throw new Error("panes not laid out");
  }
  return widget.width / (widget.width + lesson.width);
}

test.describe("Split-pane Lesson workspace (Lesson 1.1)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Widget is live on frame 1 with the 55/45 default split and the Lesson is reachable from its Topic", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "frame1");
    await expect(page.getByTestId("widget-full")).toBeVisible();
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \/ \d+$/);
    await expect(page.getByTestId("consequence-readout")).toBeVisible();
    expect(Math.abs((await paneRatio(page)) - 0.55)).toBeLessThan(0.03);

    // Frame 1 is interactive immediately: stepping works without any setup.
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \/ \d+$/);

    await page.goto(`${getE2EBaseUrl()}/topics/topic-1-agentic-architecture`);
    await page.getByTestId("open-lesson-lesson-1-1").click();
    await expect(page).toHaveURL(/\/learn\/lesson-1-1$/);
  });

  test("resizing with the keyboard persists through a cookie and the server renders it on reload", async ({
    page,
    context,
  }) => {
    const url = await openLesson(context, page, "resize");
    const separator = page.getByTestId("split-separator");
    await separator.focus();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("ArrowLeft");
    }
    const resized = await paneRatio(page);
    expect(resized).toBeLessThan(0.52);

    const cookie = (await context.cookies()).find((c) => c.name === "intercept-lesson-layout");
    expect(cookie).toBeDefined();

    // The server-rendered HTML already carries the persisted proportions (no layout jump).
    const html = await (await context.request.get(url)).text();
    const persisted = JSON.parse(decodeURIComponent(cookie?.value ?? "{}")) as { widget: number };
    const ssrGrow = /id="widget"[^>]*flex-grow:([0-9.]+)/.exec(html)?.[1];
    expect(Number(ssrGrow) * 100).toBeCloseTo(persisted.widget, 0);

    await page.reload();
    await expect(page.getByTestId("lesson-workspace")).toBeVisible();
    expect(Math.abs((await paneRatio(page)) - resized)).toBeLessThan(0.02);
  });

  test("prose cross-link pills highlight their Widget targets; Runtime Notes are dated, sourced and separate from exam canon", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "pills");
    await page.getByTestId("widget-ref-node-node_tool_executor").click();
    await expect(page.getByTestId("node-node_tool_executor")).toHaveAttribute(
      "data-highlighted",
      "true",
    );

    await page.getByTestId("widget-ref-lines-agent-loop.ts:9-13").click();
    await expect(page.getByTestId("code-line-9")).toHaveAttribute("data-focused", "true");
    await expect(page.getByTestId("code-line-13")).toHaveAttribute("data-focused", "true");
    await expect(page.getByTestId("code-line-3")).toHaveAttribute("data-focused", "false");

    const note = page.getByTestId("runtime-note-RN-16");
    await note.scrollIntoViewIfNeeded();
    await expect(note).toContainText("Exam truth");
    await expect(note).toContainText("Live runtime behavior");
    await expect(page.getByTestId("runtime-note-date-RN-16")).toHaveText("2026-12-21");
    await expect(page.getByTestId("runtime-note-source-RN-16")).toHaveAttribute(
      "href",
      /^https:\/\/(platform|code)\.claude\.com\//,
    );
    // Runtime Notes sit outside the exam-canon prose body.
    expect(
      await page.getByTestId("lesson-body").locator('[data-testid="runtime-notes"]').count(),
    ).toBe(0);
  });

  test("I don't understand: tap 1 is instant with zero network requests, tap 2 escalates the simplified snapshot to the Tutor", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "simpler");
    const requests: string[] = [];
    page.on("request", (request) => requests.push(request.url()));

    const elapsed = await page.evaluate(async () => {
      const button = document.querySelector<HTMLButtonElement>('[data-testid="dont-understand"]');
      const start = performance.now();
      button?.click();
      // Flush React's synchronous render so the measurement covers the whole client switch.
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      return performance.now() - start;
    });
    await expect(page.getByTestId("widget-simplified")).toBeVisible();
    await expect(page.getByTestId("lesson-body")).toHaveAttribute("data-view", "simpler");
    expect(elapsed).toBeLessThan(250);
    expect(requests).toEqual([]);
    await expect(page.getByTestId("tutor-escalation-slot")).toHaveAttribute(
      "data-escalated",
      "false",
    );

    await page.getByTestId("dont-understand").click();
    await page.getByTestId("tutor-toggle").waitFor();
    await expect(page.getByTestId("tutor-escalation-slot")).toHaveAttribute(
      "data-escalated",
      "true",
    );
    await page.getByText("Widget snapshot sent with this question").click();
    const snapshot = JSON.parse(
      (await page.getByTestId("tutor-escalation-snapshot").textContent()) ?? "{}",
    ) as { simplerViewActive?: boolean };
    expect(snapshot.simplerViewActive).toBe(true);
  });

  test("full keyboard navigation: palette, F6, step controls, play/pause, reset, Simpler View, Tutor drawer, Escape", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "keys");
    await page.getByTestId("pane-widget").focus();

    await page.keyboard.press("]");
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \//);
    await page.keyboard.press("[");
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \//);

    await page.keyboard.press("Space");
    await expect(page.getByTestId("play-pause")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(page.getByTestId("play-pause")).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("]");
    await page.keyboard.press("]");
    await page.keyboard.press("r");
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \//);

    // F6 cycles Widget -> Lesson -> Tutor.
    await page.keyboard.press("F6");
    await expect(page.getByTestId("pane-lesson")).toBeFocused();
    await page.keyboard.press("F6");
    await expect(page.getByTestId("tutor-dock")).toBeFocused();
    await page.keyboard.press("Shift+F6");
    await expect(page.getByTestId("pane-lesson")).toBeFocused();

    // Ctrl+\ toggles the Tutor drawer.
    await expect(page.getByTestId("tutor-toggle")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Control+\\");
    await expect(page.getByTestId("tutor-toggle")).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Control+\\");
    await expect(page.getByTestId("tutor-toggle")).toHaveAttribute("aria-expanded", "false");

    // Ctrl+K opens the palette; typing filters; Enter runs; Escape dismisses and restores focus.
    await page.keyboard.press("Control+k");
    await expect(page.getByTestId("command-palette")).toBeVisible();
    await expect(page.getByTestId("palette-input")).toBeFocused();
    await page.keyboard.type("next step");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("command-palette")).toHaveCount(0);
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \//);
    await page.keyboard.press("Control+k");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("command-palette")).toHaveCount(0);
    await expect(page.getByTestId("pane-lesson")).toBeFocused();

    // Shift+? = Simpler View.
    await page.keyboard.press("Shift+?");
    await expect(page.getByTestId("widget-simplified")).toBeVisible();
  });

  test("Break/Fix: Broken State fails the loop contract, Reference Fix passes; Tutor commands show a 1-click Undo", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "breakfix");
    const status = page.getByTestId("breakfix-status");

    await page.getByTestId("preset-broken").click();
    await expect(status).toHaveAttribute("data-passed", "false");
    await page.getByTestId("preset-reference_fix").click();
    await expect(status).toHaveAttribute("data-passed", "true");
    await page.getByTestId("preset-reset").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \//);

    // Tutor-driven command: attributed toast, then Undo restores the prior state.
    await page.waitForFunction(() => "__lessonTutorCommand" in window);
    await page.evaluate(() =>
      (window as unknown as { __lessonTutorCommand: (c: unknown) => void }).__lessonTutorCommand({
        type: "setStep",
        stepIndex: 2,
      }),
    );
    await expect(page.getByTestId("step-counter")).toHaveText(/^3 \//);
    const toast = page.getByTestId("undo-toast");
    await expect(toast).toContainText("Tutor");
    await page.getByTestId("undo-button").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \//);
    await expect(toast).toHaveCount(0);
  });
});

test.describe("Lesson workspace on mobile", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("keeps Widget state mounted when switching between Widget, Lesson and Tutor panes", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "mobile");
    await expect(page.getByTestId("mobile-tabs")).toBeVisible();

    await page.getByTestId("step-next").click();
    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^3 \//);

    await page.getByTestId("mobile-tab-lesson").click();
    await expect(page.getByTestId("lesson-prose")).toBeVisible();
    await page.getByTestId("widget-ref-node-node_tool_executor").click();
    // Activating a cross-link jumps to the Widget pane with the target highlighted.
    await expect(page.getByTestId("mobile-tab-widget")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("step-counter")).toHaveText(/^3 \//);
    await expect(page.getByTestId("node-node_tool_executor")).toHaveAttribute(
      "data-highlighted",
      "true",
    );

    await page.getByTestId("mobile-tab-tutor").click();
    await expect(page.getByTestId("tutor-escalation-slot")).toBeVisible();
    await page.getByTestId("mobile-tab-widget").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^3 \//);
  });
});

test.describe("Lesson workspace on tablet", () => {
  test.use({ viewport: { width: 820, height: 1000 } });

  test("uses a fixed 50/50 split and keeps Widget state through a resize to desktop and back", async ({
    page,
    context,
  }) => {
    await openLesson(context, page, "tablet");
    await expect(page.getByTestId("lesson-workspace")).toHaveAttribute("data-viewport", "tablet");
    expect(Math.abs((await paneRatio(page)) - 0.5)).toBeLessThan(0.03);

    await page.getByTestId("step-next").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \//);

    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.getByTestId("mobile-tabs")).toBeVisible();
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \//);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId("lesson-workspace")).toHaveAttribute("data-viewport", "desktop");
    await expect(page.getByTestId("step-counter")).toHaveText(/^2 \//);
  });
});
