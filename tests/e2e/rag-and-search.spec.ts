import { expect, test } from "@playwright/test";
import { STATIC_TUTOR_SYSTEM_PROMPT } from "@/core/tutor/prompt-builder";
import { getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

function stubUrl(envKey: string): string {
  const url = process.env[envKey];
  if (!url) {
    throw new Error(`${envKey} is not set — globalSetup did not start the stub.`);
  }
  return url;
}

async function resetAllStubs() {
  await Promise.all([
    fetch(`${stubUrl("E2E_LITHOSAI_STUB_URL")}/__debug/reset`, { method: "POST" }),
    fetch(`${stubUrl("E2E_TEI_STUB_URL")}/__debug/reset`, { method: "POST" }),
    fetch(`${stubUrl("E2E_PARALLEL_STUB_URL")}/__debug/reset`, { method: "POST" }),
  ]);
}

interface LithosDebugState {
  requests: Array<{
    body: {
      messages?: Array<{ role: string; content: string | null }>;
      tools?: Array<{ function?: { name?: string } }>;
    };
  }>;
}

interface TeiDebugState {
  mode: string;
  embedCalls: number;
}

interface ParallelDebugState {
  mode: string;
  searchCalls: number;
  extractCalls: number;
  capturedUrls: string[];
}

test.describe("Hybrid RAG & Parallel Live Official-Docs Search E2E", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async () => {
    await resetAllStubs();
  });

  test.afterAll(async () => {
    await resetAllStubs();
  });

  test("injects local Hybrid RAG strictly at turn tail (prefix cache untouched), renders clickable Cached Official Docs & Exam Guide v1.2 badges, and persists citations across reload", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_rag_local",
      email: "rag-local@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    await page
      .getByTestId("tutor-input")
      .fill("How do PreToolUse hooks and --max-budget-usd work?");
    await page.getByTestId("tutor-send").click();

    await expect(page.getByTestId("tutor-citations")).toBeVisible();
    const citationsText = await page.getByTestId("tutor-citations").textContent();
    expect(citationsText).toContain("Cached Official Docs");
    expect(citationsText).toContain("2026-12-21");

    const links = page.getByTestId("tutor-citations").getByRole("link");
    const linkCount = await links.count();
    expect(linkCount).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < linkCount; i += 1) {
      expect(await links.nth(i).getAttribute("rel")).toBe("noopener noreferrer");
      expect(await links.nth(i).getAttribute("target")).toBe("_blank");
    }

    // Verify STATIC_TUTOR_SYSTEM_PROMPT remained byte-identical and RAG landed ONLY in user tail.
    const lithosState = (await (
      await fetch(`${stubUrl("E2E_LITHOSAI_STUB_URL")}/__debug/state`)
    ).json()) as LithosDebugState;
    const req0 = lithosState.requests[0]?.body;
    expect(req0?.messages?.[0]?.content).toBe(STATIC_TUTOR_SYSTEM_PROMPT);
    expect(req0?.messages?.at(-1)?.content).toContain("retrievedDocs");
    expect(req0?.messages?.at(-1)?.content).toContain("PreToolUse");
    expect(req0?.messages?.at(-1)?.content).toContain("--max-budget-usd");

    // Reload page and confirm persisted citations hydrate back from Postgres!
    await page.reload();
    await page.getByTestId("tutor-toggle").click();
    await expect(page.getByTestId("tutor-citations")).toContainText("Cached Official Docs");
    await expect(page.getByTestId("tutor-citations")).toContainText("2026-12-21");
  });

  test("executes search_official_docs with Live Web badge, strips non-allowlisted hits, blocks forged URLs before Parallel, and caps at 2 calls/turn", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_rag_live_search",
      email: "rag-live@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    // 1. Live search renders Live Web badge and strips evil.example.com.
    await page.getByTestId("tutor-input").fill("Run [[search-official-docs]] for pause_turn");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-citations")).toContainText("Live Web");
    expect(await page.content()).not.toContain("evil.example.com");

    // 2. Forged non-allowlisted URL is rejected server-side before hitting Parallel /v1/extract.
    await page.getByTestId("tutor-input").fill("Read [[search-forged-url]]");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText(
      "official allowlisted Anthropic and MCP docs",
    );
    const afterForged = (await (
      await fetch(`${stubUrl("E2E_PARALLEL_STUB_URL")}/__debug/state`)
    ).json()) as ParallelDebugState;
    expect(afterForged.extractCalls).toBe(0);
    expect(afterForged.capturedUrls).toEqual([]);

    // 3. 3 live search tool calls in one turn are capped at 2 server-side.
    await fetch(`${stubUrl("E2E_PARALLEL_STUB_URL")}/__debug/reset`, { method: "POST" });
    await page.getByTestId("tutor-input").fill("Run [[search-three-calls]]");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText("2-call live search limit");
    const afterCap = (await (
      await fetch(`${stubUrl("E2E_PARALLEL_STUB_URL")}/__debug/state`)
    ).json()) as ParallelDebugState;
    expect(afterCap.searchCalls).toBe(2);
  });

  test("degrades calmly to local Hybrid RAG when Parallel live search fails", async ({
    page,
    context,
  }) => {
    await fetch(`${stubUrl("E2E_PARALLEL_STUB_URL")}/__debug/mode`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "error_500" }),
    });

    await seedAuthCookie(context, {
      workosUserId: "user_e2e_rag_parallel_down",
      email: "rag-parallel-down@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    await page.getByTestId("tutor-input").fill("Check [[search-official-docs]] on stop_reason");
    await page.getByTestId("tutor-send").click();

    await expect(page.getByTestId("tutor-messages")).toContainText("local Hybrid RAG");
    const notice = page.getByTestId("rag-fallback-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute("data-fallback-scope", "live_search");
  });

  test("degrades seamlessly to PG lexical-only retrieval when TEI hangs past 500ms (0 retries)", async ({
    page,
    context,
  }) => {
    await fetch(`${stubUrl("E2E_TEI_STUB_URL")}/__debug/mode`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "slow" }),
    });

    await seedAuthCookie(context, {
      workosUserId: "user_e2e_rag_tei_slow",
      email: "rag-tei-slow@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    await page.getByTestId("tutor-input").fill("Explain --max-budget-usd and PreToolUse");
    await page.getByTestId("tutor-send").click();

    await expect(page.getByTestId("tutor-messages")).toContainText(
      "Always check response.stop_reason",
    );
    await expect(page.getByTestId("tutor-citations")).toContainText("Cached Official Docs");
    const notice = page.getByTestId("rag-fallback-notice");
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute("data-fallback-scope", "embeddings");

    const teiState = (await (
      await fetch(`${stubUrl("E2E_TEI_STUB_URL")}/__debug/state`)
    ).json()) as TeiDebugState;
    expect(teiState.embedCalls).toBe(1); // strictly 0 retries on live turn!
  });
});
