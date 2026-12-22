import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { SystemClock } from "@/core/ports/clock";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import { createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  learnerConceptState,
  learnerEpisodes,
  learnerMisconceptions,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";
import { startMemoryWorker } from "@/worker/runtime";
import { getE2EAppDatabaseUrl, getE2EBaseUrl, seedAuthCookie } from "./helpers/auth-seed";

function getLithosBaseUrl(): string {
  const dbg = process.env.E2E_LITHOSAI_STUB_URL;
  if (!dbg) throw new Error("E2E_LITHOSAI_STUB_URL not set");
  return `${dbg}/v1`;
}

async function resetLithosStub(): Promise<void> {
  const dbg = process.env.E2E_LITHOSAI_STUB_URL;
  if (!dbg) return;
  await fetch(`${dbg}/__debug/reset`, { method: "POST" });
}

async function readLithosState(): Promise<{
  requests: Array<{ body: Record<string, unknown> }>;
}> {
  const dbg = process.env.E2E_LITHOSAI_STUB_URL;
  if (!dbg) throw new Error("E2E_LITHOSAI_STUB_URL not set");
  const res = await fetch(`${dbg}/__debug/state`);
  return (await res.json()) as { requests: Array<{ body: Record<string, unknown> }> };
}

test.describe("Learner Memory, pg-boss worker extraction & Up Next strip E2E", () => {
  test("extracts closed-session memory via real pg-boss worker, enforces RLS & audit invariants, renders /memory & 3-card Up Next strip", async ({
    browser,
    request,
  }) => {
    await resetLithosStub();
    const baseUrl = getE2EBaseUrl();

    // 1. Unauthenticated API routes return 401 JSON (never 302)
    for (const [method, path] of [
      ["GET", "/api/memory"],
      ["POST", "/api/memory/misconceptions/MIS-LOOP-01/dismiss"],
      ["POST", "/api/memory/misconceptions/MIS-LOOP-01/reset"],
      ["POST", "/api/memory/concepts/d1.loop.stop_reason_control/reset"],
    ] as const) {
      const res =
        method === "GET"
          ? await request.get(`${baseUrl}${path}`, { maxRedirects: 0 })
          : await request.post(`${baseUrl}${path}`, { maxRedirects: 0 });
      expect(res.status()).toBe(401);
      expect(res.headers()["content-type"]).toContain("application/json");
    }

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const appClient = createDbClient(getE2EAppDatabaseUrl());
    const worker = await startMemoryWorker({
      databaseUrl: getE2EAppDatabaseUrl(),
      db: appClient.db,
      model: createLithosAiAdapter({
        apiKey: "sk-e2e-deterministic-stub",
        baseUrl: getLithosBaseUrl(),
        model: "moonshotai/Kimi-K3.1-Pro-ultra",
      }),
      embeddingPort: null,
      clock: new SystemClock(),
      pollingIntervalSeconds: 0.5,
      registerSchedules: false,
      localConcurrency: 2,
    });

    try {
      await seedAuthCookie(contextA, {
        workosUserId: "user_e2e_mem_alpha",
        email: "mem-alpha@example.com",
        emailVerified: true,
      });
      await seedAuthCookie(contextB, {
        workosUserId: "user_e2e_mem_beta",
        email: "mem-beta@example.com",
        emailVerified: true,
      });

      const now = new Date();
      const learnerA = await resolveOrCreateLearner(appClient.db, {
        workosUserId: "user_e2e_mem_alpha",
        emailVerifiedAt: now,
      });

      // Seed: 1 due concept, 1 assessment-verified regressed Misconception (MIS-LOOP-01),
      // and 1 dismissed_by_learner Misconception (MIS-MCP-01).
      await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) => {
        await tx.insert(learnerConceptState).values({
          learnerId: learnerA.learnerId,
          conceptId: "d1.loop.stop_reason_control",
          fsrsState: 2,
          stability: 4,
          stabilityFast: 2,
          difficulty: 5,
          reps: 2,
          lapses: 1,
          scheduledDays: 3,
          learningStep: 0,
          accuracyEma: 0.55,
          transferCount: 0,
          dueAt: new Date(now.getTime() - 24 * 60 * 60 * 1_000),
          lastReviewAt: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1_000),
        });
        await tx.insert(learnerMisconceptions).values([
          {
            learnerId: learnerA.learnerId,
            code: "MIS-LOOP-01",
            status: "regressed",
            evidenceSource: "assessment",
            observationCount: 2,
            streak: [],
            firstObservedAt: now,
            lastObservedAt: now,
          },
          {
            learnerId: learnerA.learnerId,
            code: "MIS-MCP-01",
            status: "dismissed_by_learner",
            evidenceSource: "tutor_chat",
            observationCount: 1,
            streak: [],
            firstObservedAt: now,
            lastObservedAt: now,
          },
        ]);
      });

      // 2. Learner A opens Lesson 1.1, chats with Tutor, then closes the session to enqueue extraction.
      const pageA = await contextA.newPage();
      await pageA.goto(`${baseUrl}/learn/lesson-1-1`);
      await pageA.getByTestId("tutor-toggle").click();
      await pageA.getByTestId("tutor-input").fill("Why check stop_reason?");
      await pageA.getByTestId("tutor-send").click();
      await expect(pageA.getByTestId("tutor-messages")).toContainText(
        "Always check response.stop_reason",
      );

      const sessionRes = await contextA.request.get(
        `${baseUrl}/api/tutor/sessions?scopeType=lesson&lessonId=lesson-1-1`,
      );
      expect(sessionRes.status()).toBe(200);
      const sessionJson = (await sessionRes.json()) as {
        session: { tutorSessionId: string } | null;
      };
      const sessionId = sessionJson.session?.tutorSessionId;
      expect(sessionId).toBeTruthy();

      const closeRes = await contextA.request.post(
        `${baseUrl}/api/tutor/sessions/${sessionId}/close`,
      );
      expect(closeRes.status()).toBe(200);

      // 3. Wait for real pg-boss worker to extract & persist memory rows.
      await expect
        .poll(
          async () =>
            withLearnerTx(appClient.db, learnerA.learnerId, async (tx) => {
              const [sess] = await tx
                .select({ status: tutorSessions.extractionStatus })
                .from(tutorSessions)
                .where(eq(tutorSessions.tutorSessionId, sessionId ?? ""));
              return sess?.status;
            }),
          { timeout: 15_000 },
        )
        .toBe("completed");

      await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) => {
        const summaries = await tx.select().from(tutorSessionSummaries);
        expect(summaries).toHaveLength(1);
        const episodes = await tx.select().from(learnerEpisodes);
        expect(episodes).toHaveLength(1);

        const mis = await tx.select().from(learnerMisconceptions);
        const byCode = new Map(mis.map((m) => [m.code, m] as const));
        // Assessment-verified regressed flag MUST stay untouched!
        expect(byCode.get("MIS-LOOP-01")).toMatchObject({
          status: "regressed",
          evidenceSource: "assessment",
          observationCount: 2,
        });
        // Learner dismissal MUST stay untouched!
        expect(byCode.get("MIS-MCP-01")).toMatchObject({
          status: "dismissed_by_learner",
          evidenceSource: "tutor_chat",
        });
        // Fresh inferred tutor_chat Misconception persisted!
        expect(byCode.get("MIS-LOOP-02")).toMatchObject({
          status: "active",
          evidenceSource: "tutor_chat",
        });
      });

      // 4. Learner A visits /memory via AppShell nav link and verifies UI + dismiss/reset persistence
      await pageA.getByRole("link", { name: "Memory" }).click();
      await expect(pageA).toHaveURL(/\/memory$/);
      await expect(pageA.getByTestId("memory-view")).toBeVisible();
      await expect(pageA.locator('[data-testid^="domain-card-"]')).toHaveCount(5);
      await expect(pageA.getByTestId("due-concept-d1.loop.stop_reason_control")).toBeVisible();
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-01")).toHaveAttribute(
        "data-evidence-source",
        "assessment",
      );
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-02")).toHaveAttribute(
        "data-evidence-source",
        "tutor_chat",
      );
      await expect(pageA.getByTestId("session-summaries-list")).toContainText(
        "Practiced stop_reason loop control",
      );
      // Zero reasoning leaked to UI
      expect(await pageA.content()).not.toContain("E2E_EXTRACTION_PRIVATE_REASONING");

      // Dismiss MIS-LOOP-02 and reload to prove persistence
      await pageA.getByTestId("dismiss-misconception-MIS-LOOP-02").click();
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-02")).toHaveAttribute(
        "data-status",
        "dismissed_by_learner",
      );
      await pageA.reload();
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-02")).toHaveAttribute(
        "data-status",
        "dismissed_by_learner",
      );

      // Reset MIS-LOOP-02 and reload to prove persistence
      await pageA.getByTestId("reset-misconception-MIS-LOOP-02").click();
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-02")).toHaveAttribute(
        "data-status",
        "active",
      );
      await pageA.reload();
      await expect(pageA.getByTestId("misconception-row-MIS-LOOP-02")).toHaveAttribute(
        "data-status",
        "active",
      );

      // 5. Cross-learner RLS isolation: Learner B gets 404 attempting dismiss/reset on Learner A's entries
      const crossDismiss = await contextB.request.post(
        `${baseUrl}/api/memory/misconceptions/MIS-LOOP-01/dismiss`,
      );
      expect(crossDismiss.status()).toBe(404);
      const crossReset = await contextB.request.post(
        `${baseUrl}/api/memory/concepts/d1.loop.stop_reason_control/reset`,
      );
      expect(crossReset.status()).toBe(404);

      // 6. Roadmap 3-card Up Next strip links cleanly to /learn#lesson-widget & /drills?scenario=S4
      await pageA.goto(`${baseUrl}/`);
      await expect(pageA.getByTestId("up-next-strip")).toBeVisible();
      await expect(pageA.locator('[data-testid^="up-next-card-"]')).toHaveCount(3);
      await expect(pageA.getByTestId("up-next-card-1")).toContainText("MIS-LOOP-01");
      await pageA.getByTestId("up-next-card-2").getByRole("link").click();
      await expect(pageA).toHaveURL(/\/drills\?scenario=S4&mode=quick_5$/);
      await expect(pageA.getByTestId("scenario-filter-S4")).toHaveAttribute("aria-pressed", "true");

      // 7. New Tutor session receives extracted summary & episode inside frozen session-start snapshot!
      await pageA.goto(`${baseUrl}/learn/lesson-1-1`);
      await pageA.getByTestId("tutor-toggle").click();
      await pageA.getByTestId("tutor-input").fill("What should I focus on next?");
      await pageA.getByTestId("tutor-send").click();
      await expect(pageA.getByTestId("tutor-messages")).toContainText(
        "Always check response.stop_reason",
      );
      const stub = await readLithosState();
      const latestStreamReq = [...stub.requests].reverse().find((r) => r.body.stream === true);
      const sysPromptText = JSON.stringify(latestStreamReq?.body.messages ?? []);
      expect(sysPromptText).toContain("Practiced stop_reason loop control");
      expect(sysPromptText).toContain("E2E extracted episode");
    } finally {
      await worker.stop();
      await appClient.close();
      await contextA.close();
      await contextB.close();
    }
  });
});
