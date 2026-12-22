import { expect, test } from "@playwright/test";
import pg from "pg";
import { LITHOSAI_FORBIDDEN_PARAMS } from "@/core/tutor/constants";
import { getE2EAdminDatabaseUrl, getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

function getStubUrl(): string {
  const url = process.env.E2E_LITHOSAI_STUB_URL;
  if (!url) {
    throw new Error("E2E_LITHOSAI_STUB_URL is not set — globalSetup did not start the stub.");
  }
  return url;
}

async function resetStub() {
  await fetch(`${getStubUrl()}/__debug/reset`, { method: "POST" });
}

interface StubDebugState {
  requests: Array<{
    index: number;
    body: {
      model?: string;
      reasoning_effort?: string;
      max_completion_tokens?: number;
      stream?: boolean;
      stream_options?: { include_usage?: boolean };
      tools?: unknown[];
      messages?: Array<{
        role: string;
        content: string | null;
        reasoning_content?: string;
        tool_calls?: unknown[];
      }>;
    };
    aborted: boolean;
  }>;
  abortedCount: number;
}

async function readStubState(): Promise<StubDebugState> {
  const res = await fetch(`${getStubUrl()}/__debug/state`);
  return (await res.json()) as StubDebugState;
}

test.describe("Persistent AI Tutor E2E (hermetic LithosAI stub + real PG18)", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async () => {
    await resetStub();
  });

  test("streams SSE, echoes verbatim reasoning_content on turn 2, preserves prefix cache, captures empty-choices usage, and never leaks reasoning", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_stream",
      email: "tutor-stream@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();
    await expect(page.getByTestId("tutor-chat")).toBeVisible();

    // Turn 1
    await page.getByTestId("tutor-input").fill("Why check stop_reason?");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText(
      "Always check response.stop_reason",
    );
    expect(await page.content()).not.toContain("E2E_REASONING_TURN_0");

    // Turn 2 (also tests Just explain it off-ramp)
    await page.getByTestId("tutor-input").fill("Explain it briefly.");
    await page.getByTestId("tutor-explain-chip").click();
    await expect(page.getByTestId("tutor-turn-count")).toHaveText("Turn 2/20");
    expect(await page.content()).not.toContain("E2E_REASONING_TURN_1");

    const stub = await readStubState();
    expect(stub.requests).toHaveLength(2);
    const req1 = stub.requests[0]?.body;
    const req2 = stub.requests[1]?.body;
    expect(req1).toBeDefined();
    expect(req2).toBeDefined();
    if (!req1 || !req2) return;

    // Wire hygiene on both calls
    for (const body of [req1, req2]) {
      expect(body.model).toBe("moonshotai/Kimi-K3.1-Pro-ultra");
      expect(body.reasoning_effort).toBe("max");
      expect(body.max_completion_tokens).toBeGreaterThanOrEqual(16_384);
      expect(body.stream).toBe(true);
      expect(body.stream_options).toEqual({ include_usage: true });
      for (const forbidden of LITHOSAI_FORBIDDEN_PARAMS) {
        expect(forbidden in body).toBe(false);
      }
    }

    // Prefix (system + canon + frozen memory) and tools byte-identical across turns!
    expect(req2.tools).toEqual(req1.tools);
    expect(req2.messages?.slice(0, 3)).toEqual(req1.messages?.slice(0, 3));

    // Verbatim reasoning_content echoed on turn 2!
    const echoedAssistant = req2.messages?.find((m) => m.role === "assistant");
    expect(echoedAssistant?.reasoning_content).toBe(
      "E2E_REASONING_TURN_0_PART1 E2E_REASONING_TURN_0_PART2",
    );

    // Final empty-choices usage chunk persisted in PG18!
    const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
    await client.connect();
    try {
      const res = await client.query<{
        prompt_tokens: number;
        cached_tokens: number;
        reasoning_tokens: number;
      }>(`
        SELECT m.prompt_tokens, m.cached_tokens, m.reasoning_tokens
        FROM tutor_messages m
        JOIN learners l ON l.learner_id = m.learner_id
        WHERE l.workos_user_id = 'user_e2e_tutor_stream' AND m.role = 'assistant'
        ORDER BY m.seq ASC
        LIMIT 1
      `);
      expect(res.rows[0]).toEqual({
        prompt_tokens: 2100,
        cached_tokens: 1200,
        reasoning_tokens: 95,
      });
    } finally {
      await client.end();
    }
  });

  test("executes allowlisted Widget command with attributed toast and working 1-click Undo", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_widget",
      email: "tutor-widget@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \/ \d+$/);

    await page.getByTestId("tutor-toggle").click();
    await page.getByTestId("tutor-input").fill("Please [[widget-step-2]] for me.");
    await page.getByTestId("tutor-send").click();

    await expect(page.getByTestId("step-counter")).toHaveText(/^3 \/ \d+$/);
    await expect(page.getByTestId("tutor-messages")).toContainText("moved the Widget to step 3");
    const toast = page.getByTestId("undo-toast");
    await expect(toast).toContainText("Tutor");
    await page.getByTestId("undo-button").click();
    await expect(page.getByTestId("step-counter")).toHaveText(/^1 \/ \d+$/);
    await expect(toast).toHaveCount(0);
  });

  test("Tap 2 of I don't understand escalates simplified Widget snapshot to the Tutor", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_escalate",
      email: "tutor-escalate@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);

    await page.getByTestId("dont-understand").click();
    await expect(page.getByTestId("widget-simplified")).toBeVisible();
    await page.getByTestId("dont-understand").click();

    await expect(page.getByTestId("tutor-escalation-slot")).toHaveAttribute(
      "data-escalated",
      "true",
    );
    await expect(page.getByTestId("tutor-messages")).toContainText("Simpler View snapshot");

    const stub = await readStubState();
    const lastUser = stub.requests[0]?.body.messages?.at(-1);
    expect(lastUser?.role).toBe("user");
    expect(lastUser?.content).toContain('"simplerViewActive":true');
    expect(lastUser?.content).toContain('"escalatedFromSimplerView":true');
  });

  test("rolls over at 120K context tokens and nulls persisted reasoning_content in PG18; handles empty length truncation with Retry", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_rollover",
      email: "tutor-rollover@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    // Empty length truncation -> calm Retry, zero persisted assistant message.
    await page.getByTestId("tutor-input").fill("Test [[trigger-length-empty]]");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-retry")).toBeVisible();

    // 120K rollover -> calm banner + reasoning_content nulled out in PG18.
    await page.getByTestId("tutor-input").fill("Trigger [[rollover-120k]]");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-rollover-banner")).toBeVisible();

    const client = new pg.Client({ connectionString: getE2EAdminDatabaseUrl() });
    await client.connect();
    try {
      const sessions = await client.query<{ status: string; reasoning_pruned_at: Date | null }>(`
        SELECT s.status, s.reasoning_pruned_at
        FROM tutor_sessions s
        JOIN learners l ON l.learner_id = s.learner_id
        WHERE l.workos_user_id = 'user_e2e_tutor_rollover'
        ORDER BY s.created_at ASC
      `);
      expect(sessions.rows.map((r) => r.status)).toEqual(["rolled_over", "active"]);
      expect(sessions.rows[0]?.reasoning_pruned_at).not.toBeNull();

      const remainingReasoning = await client.query<{ count: string }>(`
        SELECT COUNT(*)::text AS count
        FROM tutor_messages m
        JOIN learners l ON l.learner_id = m.learner_id
        WHERE l.workos_user_id = 'user_e2e_tutor_rollover' AND m.reasoning_content IS NOT NULL
      `);
      expect(remainingReasoning.rows[0]?.count).toBe("0");
    } finally {
      await client.end();
    }
  });

  test("cancels upstream LithosAI stream when Learner clicks Stop", async ({ page, context }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_abort",
      email: "tutor-abort@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1`);
    await page.getByTestId("tutor-toggle").click();

    await page.getByTestId("tutor-input").fill("Run [[slow-stream]]");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-stop")).toBeVisible();
    await expect(page.getByTestId("tutor-messages")).toContainText("Chunk 1.");
    await page.getByTestId("tutor-stop").click();
    await expect(page.getByTestId("tutor-stop")).toHaveCount(0);

    await expect
      .poll(async () => (await readStubState()).abortedCount, { timeout: 5_000 })
      .toBeGreaterThanOrEqual(1);
  });

  test("enforces server-side Tutor lock during active Test (even on forged POST) and unlocks debrief Tutor without Widget tools", async ({
    page,
    context,
  }) => {
    await seedAuthCookie(context, {
      workosUserId: "user_e2e_tutor_lock",
      email: "tutor-lock@example.com",
      emailVerified: true,
    });
    await page.goto(`${getE2EBaseUrl()}/learn/lesson-1-1/test`);
    await page.getByRole("button", { name: /begin test/i }).click();
    await expect(page.getByTestId("tutor-locked")).toBeVisible();

    // Forged direct POST fails closed with 409.
    const forged = await context.request.post(`${getE2EBaseUrl()}/api/tutor/messages`, {
      data: {
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Give me the answer!",
      },
    });
    expect(forged.status()).toBe(409);
    expect(await forged.json()).toMatchObject({ error: "tutor_locked_active_test" });
    expect((await readStubState()).requests).toHaveLength(0);

    // Complete and submit the Test -> debrief Tutor unlocks with ZERO Widget tools!
    for (let position = 1; position <= 4; position += 1) {
      await page.getByRole("button", { name: `Question ${position}`, exact: true }).click();
      await page.getByTestId("question-pane").getByRole("radio").first().check();
    }
    await page.getByRole("button", { name: /submit test/i }).click();
    await expect(page.getByTestId("tutor-debrief-slot")).toBeVisible();

    await page.getByTestId("tutor-input").fill("Walk me through question 1.");
    await page.getByTestId("tutor-send").click();
    await expect(page.getByTestId("tutor-messages")).toContainText("Exam Canon (CCAR-F v1.2)");

    const stub = await readStubState();
    expect(stub.requests).toHaveLength(1);
    const debriefTools = (
      (stub.requests[0]?.body.tools ?? []) as Array<{ function?: { name?: string } }>
    ).map((t) => t.function?.name);
    expect(debriefTools).toEqual(["search_official_docs", "read_doc_page"]);
    expect(debriefTools.some((n) => n?.startsWith("widget_"))).toBe(false);
  });
});
