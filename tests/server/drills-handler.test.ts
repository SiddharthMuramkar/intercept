import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { createDbClient, type DbClient } from "@/db/client";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import {
  handleDrillGet,
  handleDrillItemSubmit,
  handleDrillMetaGet,
  handleDrillStart,
} from "@/lib/api/drills-handler";
import { handleTutorMessagePost, handleTutorSessionGet } from "@/lib/api/tutor-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { resolveDrillDebriefTutorContext } from "@/lib/drills/drill-debrief-context";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

const T0 = new Date("2026-12-22T14:00:00.000Z");

function fakeAuth(identity: AuthenticatedIdentity | null): AuthPort {
  return {
    getAuthenticatedIdentity: async () => identity,
    getSignInUrl: async () => "https://example.test/signin",
  };
}

function fakeModel(capturedTools: unknown[][]): TutorModelPort {
  return {
    async *streamCompletion(req) {
      capturedTools.push([...(req.tools ?? [])]);
      yield { type: "thinking_started" };
      yield { type: "content_delta", text: "Debrief coaching response." };
      yield {
        type: "completed",
        content: "Debrief coaching response.",
        reasoningContent: "server-only reasoning",
        toolCalls: [],
        finishReason: "stop",
        usage: {
          promptTokens: 500,
          cachedTokens: 0,
          completionTokens: 20,
          reasoningTokens: 5,
          totalTokens: 520,
        },
      };
    },
    async completeJson() {
      throw new Error("unused");
    },
  };
}

describe("Scenario Drills HTTP handlers & Tutor drill_debrief gating", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let clock: VirtualClock;
  let aliceAuth: AuthPort;
  let bobAuth: AuthPort;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_drills_handler" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);
    await syncCurriculumToDatabase(admin.db, await loadFullCurriculum());
  }, 120_000);

  afterAll(async () => {
    await admin?.close();
    await app?.close();
    await pg?.stop();
  });

  beforeEach(() => {
    clock = new VirtualClock(T0);
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    aliceAuth = fakeAuth({
      workosUserId: `user_dh_a_${suffix}`,
      email: `a-${suffix}@example.com`,
      emailVerified: true,
    });
    bobAuth = fakeAuth({
      workosUserId: `user_dh_b_${suffix}`,
      email: `b-${suffix}@example.com`,
      emailVerified: true,
    });
  });

  it("rejects unauthenticated requests with 401 JSON", async () => {
    const res = await handleDrillMetaGet({
      auth: fakeAuth(null),
      db: app.db,
      catalog: getStaticAssessmentCatalog(),
      clock,
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: "unauthenticated" });
  });

  it("gates Tutor drill_debrief until the specific item is submitted and disables Widget tools", async () => {
    const catalog = getStaticAssessmentCatalog();
    const startReq = new NextRequest("http://localhost/api/drills", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "quick_5", filterScenario: "S4", paceTimerEnabled: false }),
    });
    const startedRes = await handleDrillStart(startReq, {
      auth: aliceAuth,
      db: app.db,
      catalog,
      clock,
    });
    expect(startedRes.status).toBe(200);
    const drill = (await startedRes.json()) as {
      drillId: string;
      itemCount: number;
      items: Array<{ itemId: string }>;
    };
    expect(drill.itemCount).toBe(5);
    expect(JSON.stringify(drill)).not.toMatch(
      /correctOption|winningRationale|distractorRationales|MIS-/,
    );

    const firstItem = drill.items[0];
    const secondItem = drill.items[1];
    if (!firstItem || !secondItem) throw new Error("Expected at least two drill items");

    // Bob cannot read Alice's drill (404).
    const bobGet = await handleDrillGet(drill.drillId, {
      auth: bobAuth,
      db: app.db,
      catalog,
      clock,
    });
    expect(bobGet.status).toBe(404);

    // Tutor GET reports locked while item is unanswered.
    const capturedTools: unknown[][] = [];
    const tutorDeps = {
      auth: aliceAuth,
      db: app.db,
      model: fakeModel(capturedTools),
      clock,
      hasActiveTestAttempt: async () => false,
      resolveLessonContext: async () => null,
      resolveTestDebriefContext: async () => null,
      resolveDrillDebriefContext: (learnerId: string, drillId: string, itemId: string) =>
        resolveDrillDebriefTutorContext(app.db, clock, learnerId, drillId, itemId),
    };

    const lockedSessionGet = await handleTutorSessionGet(
      new NextRequest(
        `http://localhost/api/tutor/sessions?scopeType=drill_debrief&drillId=${drill.drillId}&itemId=${firstItem.itemId}`,
      ),
      tutorDeps,
    );
    expect(lockedSessionGet.status).toBe(200);
    expect(await lockedSessionGet.json()).toMatchObject({
      locked: true,
      reason: "unanswered_drill_item",
    });

    // Tutor POST fails closed with 409 before the item is submitted.
    const lockedPost = await handleTutorMessagePost(
      new NextRequest("http://localhost/api/tutor/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scopeType: "drill_debrief",
          drillId: drill.drillId,
          itemId: firstItem.itemId,
          message: "Give me a hint!",
        }),
      }),
      tutorDeps,
    );
    expect(lockedPost.status).toBe(409);
    expect(await lockedPost.json()).toMatchObject({ error: "tutor_locked_unanswered_item" });
    expect(capturedTools).toHaveLength(0);

    // Submit item 1; Tutor unlocks for item 1 with tools: [] while item 2 stays locked!
    const submitRes = await handleDrillItemSubmit(
      new NextRequest(
        `http://localhost/api/drills/${drill.drillId}/items/${firstItem.itemId}/submit`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ selected: "A", flagged: false }),
        },
      ),
      drill.drillId,
      firstItem.itemId,
      { auth: aliceAuth, db: app.db, catalog, clock },
    );
    expect(submitRes.status).toBe(200);

    const unlockedPost = await handleTutorMessagePost(
      new NextRequest("http://localhost/api/tutor/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scopeType: "drill_debrief",
          drillId: drill.drillId,
          itemId: firstItem.itemId,
          message: "Explain why each distractor was wrong.",
        }),
      }),
      tutorDeps,
    );
    expect(unlockedPost.status).toBe(200);
    const sseBody = await unlockedPost.text();
    expect(sseBody).toContain("Debrief coaching response.");
    expect(sseBody).not.toContain("server-only reasoning");
    expect(capturedTools).toEqual([[]]);

    // Item 2 is STILL unanswered and locked!
    const secondLockedPost = await handleTutorMessagePost(
      new NextRequest("http://localhost/api/tutor/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          scopeType: "drill_debrief",
          drillId: drill.drillId,
          itemId: secondItem.itemId,
          message: "Tell me the answer to question 2.",
        }),
      }),
      tutorDeps,
    );
    expect(secondLockedPost.status).toBe(409);
  });
});
