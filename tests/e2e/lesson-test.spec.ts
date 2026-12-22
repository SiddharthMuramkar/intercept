import fs from "node:fs";
import path from "node:path";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

const LESSON_ID = "lesson-1-1";
const TEST_PATH = `/learn/${LESSON_ID}/test`;
const KEY_FILE = path.resolve(
  process.cwd(),
  "src/curriculum/keys/tests/topic-1-agentic-architecture/lesson-1-1.ts",
);
const FORBIDDEN_FIELDS = [
  "winningRationale",
  "distractorRationales",
  "distractorMisconceptions",
  "correctOption",
];

/** First 48 chars of every long string literal in the answer-key file. */
function keyFingerprints(): string[] {
  const source = fs.readFileSync(KEY_FILE, "utf8");
  const literals = [...source.matchAll(/"((?:[^"\\]|\\.){70,})"/g)].map((m) => m[1] ?? "");
  const fingerprints = literals
    .map((literal) => literal.replace(/\\'/g, "'").slice(0, 48))
    .filter((snippet) => !snippet.startsWith("https://"));
  expect(fingerprints.length).toBeGreaterThanOrEqual(20);
  return fingerprints;
}

async function signIn(context: BrowserContext, user: string) {
  await seedAuthCookie(context, {
    workosUserId: `user_e2e_test_${user}`,
    email: `test-${user}@example.com`,
    emailVerified: true,
  });
}

function collectBodies(page: Page) {
  const bodies: { url: string; type: string; text: string }[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", (response) => {
    const url = response.url();
    if (!url.startsWith(getE2EBaseUrl())) return;
    pending.push(
      response
        .text()
        .then((text) => {
          bodies.push({ url, type: response.headers()["content-type"] ?? "", text });
        })
        .catch(() => undefined),
    );
  });
  return {
    bodies,
    async settled() {
      await Promise.all(pending);
      return bodies;
    },
  };
}

async function optionTexts(page: Page): Promise<string[]> {
  return page.getByTestId("question-pane").locator("label").allInnerTexts();
}

test.describe("Per-Lesson Test (Lesson 1.1)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("keeps keys and rationales server-side, locks the Tutor, grades on the server, reveals A–D, deep-links to the Widget, and reshuffles on retake", async ({
    page,
    context,
  }) => {
    await signIn(context, "main");
    const fingerprints = keyFingerprints();
    const collector = collectBodies(page);

    await page.goto(`${getE2EBaseUrl()}${TEST_PATH}`);
    await page.getByRole("button", { name: /begin test/i }).click();
    await expect(page.getByTestId("exam-scenario-pane")).toBeVisible();

    // Layout: read-only Exam Scenario on the left, single-select A–D + Flag on the right.
    const left = await page.getByTestId("exam-scenario-pane").boundingBox();
    const right = await page.getByTestId("question-pane").boundingBox();
    expect(left && right && left.x < right.x).toBe(true);
    await expect(page.getByTestId("exam-scenario-pane").getByRole("radio")).toHaveCount(0);
    await expect(page.getByTestId("exhibit")).toBeVisible();
    await expect(page.getByTestId("question-pane").getByRole("radio")).toHaveCount(4);
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");
    await expect(page.getByTestId("tutor-locked")).toBeVisible();

    const flag = page.getByRole("button", { name: /flag for review/i });
    await expect(flag).toHaveAttribute("aria-pressed", "false");
    await flag.click();
    await expect(flag).toHaveAttribute("aria-pressed", "true");

    const firstAttemptOptions = await optionTexts(page);

    // Active-attempt leak scan: DOM, every network body (HTML / RSC / JSON / JS), no key data.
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

    // The Tutor is also locked on the Lesson page while the attempt is open.
    await page.goto(`${getE2EBaseUrl()}/learn/${LESSON_ID}`);
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "true");

    // Resume the same attempt, answer every question, submit.
    await page.goto(`${getE2EBaseUrl()}${TEST_PATH}`);
    await page.getByRole("button", { name: /resume test/i }).click();
    await expect(page.getByTestId("question-pane")).toBeVisible();
    expect(await optionTexts(page)).toEqual(firstAttemptOptions);
    for (let position = 1; position <= 4; position += 1) {
      await page.getByRole("button", { name: `Question ${position}`, exact: true }).click();
      await page.getByTestId("question-pane").getByRole("radio").first().check();
    }
    await expect(page.getByTestId("progress")).toHaveText("4 / 4 answered");
    await page.getByRole("button", { name: /submit test/i }).click();

    // Debrief: all four rationales per item, deep link, unlocked Tutor slot.
    await expect(page.getByTestId("test-debrief")).toBeVisible();
    await expect(page.getByTestId("score")).toContainText("/ 4");
    const debriefText = await page.getByTestId("test-debrief").innerText();
    expect(debriefText).toContain("Incorrect (DA-");
    const keySource = fs.readFileSync(KEY_FILE, "utf8");
    const rationaleBlocks = [
      ...keySource.matchAll(/distractorRationales:\s*\{([\s\S]*?)\n\s*\},/g),
    ].map((m) => m[1] ?? "");
    expect(rationaleBlocks).toHaveLength(4);
    const rationaleLiterals = rationaleBlocks.flatMap((block) =>
      [...block.matchAll(/^\s+[ABCD]:\s*"((?:[^"\\]|\\.)+)",$/gm)].map((m) =>
        (m[1] ?? "").replace(/\\'/g, "'"),
      ),
    );
    expect(rationaleLiterals).toHaveLength(16);
    const winningLiterals = [...keySource.matchAll(/winningRationale:\s*"((?:[^"\\]|\\.)+)"/g)].map(
      (m) => (m[1] ?? "").replace(/\\'/g, "'"),
    );
    expect(winningLiterals).toHaveLength(4);
    const normalizedDebrief = debriefText.replace(/\s+/g, " ");
    for (const rationale of [...rationaleLiterals, ...winningLiterals]) {
      expect(normalizedDebrief).toContain(rationale.slice(0, 48));
    }
    await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");
    await expect(page.getByTestId("memory-summary")).toContainText("→");

    // Deep link back to the parent Lesson's Widget.
    await page.getByRole("link", { name: /review in the lesson widget/i }).click();
    await expect(page).toHaveURL(new RegExp(`/learn/${LESSON_ID}\\?from=test#lesson-widget$`));
    await expect(page.getByTestId("pane-widget")).toBeVisible();
    await expect(page.locator("#lesson-widget")).toHaveCount(1);
    await expect(page.getByTestId("tutor-dock")).toHaveAttribute("data-locked", "false");

    // Unlimited retakes reshuffle option order.
    await page.goto(`${getE2EBaseUrl()}${TEST_PATH}`);
    await page.getByRole("button", { name: /begin test/i }).click();
    await expect(page.getByTestId("question-pane")).toBeVisible();
    expect(await optionTexts(page)).not.toEqual(firstAttemptOptions);
  });

  test("rejects unauthenticated attempt requests and hides other Learners' attempts", async ({
    browser,
    page,
    context,
  }) => {
    const anonymous = await page.request.post(`${getE2EBaseUrl()}/api/tests/attempts`, {
      data: { lessonId: LESSON_ID },
    });
    expect(anonymous.status()).toBe(401);

    await signIn(context, "owner");
    const started = await context.request.post(`${getE2EBaseUrl()}/api/tests/attempts`, {
      data: { lessonId: LESSON_ID },
    });
    expect(started.status()).toBe(200);
    const { attemptId } = (await started.json()) as { attemptId: string };

    const otherContext = await browser.newContext();
    await signIn(otherContext, "intruder");
    const intruder = await otherContext.request.get(
      `${getE2EBaseUrl()}/api/tests/attempts/${attemptId}`,
    );
    expect(intruder.status()).toBe(404);
    await otherContext.close();
  });
});
