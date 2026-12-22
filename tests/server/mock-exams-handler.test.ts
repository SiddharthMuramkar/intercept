import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import type { TutorModelPort, TutorStreamEvent } from "@/core/ports/tutor-model";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { MISCONCEPTIONS } from "@/curriculum/registries";
import { type AppDb, createDbClient } from "@/db/client";
import { resolveOrCreateLearner } from "@/db/rls";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import {
  handleMockExamItemGet,
  handleMockExamItemPatch,
  handleMockExamOverviewGet,
  handleMockExamSessionGet,
  handleMockExamSessionStart,
  handleMockExamSubmit,
} from "@/lib/api/mock-exams-handler";
import { handleTutorMessagePost, handleTutorSessionGet } from "@/lib/api/tutor-handler";
import { createAssessmentCatalog } from "@/lib/assessment/catalog";
import { hasActiveMockExamSession } from "@/lib/mock-exam/service";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";
import { loadMockExamFixture120, seedMockFixtureMetadata } from "../helpers/seed-mock-fixture";

function fakeAuth(identity: AuthenticatedIdentity | null): AuthPort {
  return {
    getAuthenticatedIdentity: async () => identity,
    getSignInUrl: async () => "/login",
  };
}

function makeFakeModel(): {
  model: TutorModelPort;
  calls: Array<{ tools?: readonly unknown[]; messages: readonly unknown[] }>;
} {
  const calls: Array<{ tools?: readonly unknown[]; messages: readonly unknown[] }> = [];
  const model: TutorModelPort = {
    streamCompletion(req) {
      calls.push({ tools: req.tools, messages: req.messages });
      const chunks: TutorStreamEvent[] = [
        { type: "thinking_started" },
        { type: "content_delta", text: "Debrief guidance ready." },
        {
          type: "completed",
          content: "Debrief guidance ready.",
          reasoningContent: "secret reasoning",
          toolCalls: [],
          finishReason: "stop",
          usage: {
            promptTokens: 200,
            cachedTokens: 0,
            completionTokens: 20,
            reasoningTokens: 5,
            totalTokens: 225,
          },
        },
      ];
      return {
        async *[Symbol.asyncIterator]() {
          for (const c of chunks) yield c;
        },
      };
    },
    async completeJson() {
      throw new Error("unused");
    },
  };
  return { model, calls };
}

describe("mock-exams HTTP handlers + fail-closed Tutor lock & debrief (real PG18)", () => {
  let pg: EphemeralPg18;
  let adminClient: ReturnType<typeof createDbClient>;
  let appClient: ReturnType<typeof createDbClient>;
  let adminDb: AppDb;
  let appDb: AppDb;
  let catalog: ReturnType<typeof createAssessmentCatalog>;

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    adminClient = createDbClient(pg.adminUrl);
    appClient = createDbClient(pg.appUrl);
    adminDb = adminClient.db;
    appDb = appClient.db;

    await syncCurriculumToDatabase(adminDb, await loadFullCurriculum());
    const fixture = loadMockExamFixture120();
    await seedMockFixtureMetadata(adminDb, fixture);
    catalog = createAssessmentCatalog({
      publicItems: fixture.publicItems,
      keys: fixture.keys,
      misconceptions: Object.values(MISCONCEPTIONS).map((m) => ({
        code: m.code,
        conceptId: m.conceptId,
        title: m.title,
        remediationHint: m.remediationHint,
        allowSingleItemFallback: m.allowSingleItemFallback,
      })),
    });
  });

  afterAll(async () => {
    await appClient?.pool.end();
    await adminClient?.pool.end();
    await pg?.stop();
  });

  it("returns 401 JSON on unauthenticated and unverified requests with Cache-Control: no-store", async () => {
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const unauth = await handleMockExamOverviewGet({
      auth: fakeAuth(null),
      db: appDb,
      clock,
      catalog,
    });
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("cache-control")).toBe("no-store");

    const unverified = await handleMockExamSessionStart(
      new NextRequest("http://localhost/api/mocks/sessions", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      {
        auth: fakeAuth({
          workosUserId: "user_unverified",
          email: "u@example.com",
          emailVerified: false,
        }),
        db: appDb,
        clock,
        catalog,
      },
    );
    expect(unverified.status).toBe(401);
    expect(await unverified.json()).toMatchObject({ error: "email_verification_required" });
  });

  it("enforces fail-closed Tutor lock during active Mock Exam, delivers single items without leaks, and unlocks zero-tool mock_debrief after submit", async () => {
    const clock = new VirtualClock(new Date("2026-12-10T10:00:00Z"));
    const identity: AuthenticatedIdentity = {
      workosUserId: "user_mock_http_1",
      email: "mock-http@example.com",
      emailVerified: true,
    };
    const auth = fakeAuth(identity);
    await resolveOrCreateLearner(appDb, {
      workosUserId: identity.workosUserId,
      emailVerifiedAt: clock.now(),
    });
    const mockDeps = { auth, db: appDb, clock, catalog };

    const startRes = await handleMockExamSessionStart(
      new NextRequest("http://localhost/api/mocks/sessions", {
        method: "POST",
        body: JSON.stringify({}),
      }),
      mockDeps,
    );
    expect(startRes.status).toBe(201);
    expect(startRes.headers.get("cache-control")).toBe("no-store");
    const started = (await startRes.json()) as { sessionId: string; status: string };
    expect(started.status).toBe("in_progress");
    expect(JSON.stringify(started)).not.toContain("item-mock-");
    expect(JSON.stringify(started)).not.toContain("fixture-secret-rationale");

    // Fetch single item 1 and autosave + flag it.
    const itemRes = await handleMockExamItemGet(started.sessionId, "1", mockDeps);
    expect(itemRes.status).toBe(200);
    expect(itemRes.headers.get("cache-control")).toBe("no-store");
    const itemBody = await itemRes.text();
    expect(itemBody).not.toContain("fixture-secret-rationale");
    expect(itemBody).not.toContain("correctOption");
    expect(itemBody).not.toContain("MIS-");

    const patchRes = await handleMockExamItemPatch(
      new NextRequest(`http://localhost/api/mocks/sessions/${started.sessionId}/items/1`, {
        method: "PATCH",
        body: JSON.stringify({ selectedDisplay: "A", flagged: true }),
      }),
      started.sessionId,
      "1",
      mockDeps,
    );
    expect(patchRes.status).toBe(200);
    expect(await patchRes.json()).toMatchObject({ answeredCount: 1, flaggedCount: 1 });

    // Forged Tutor POST fails closed with 409 tutor_locked_active_mock!
    const { model, calls } = makeFakeModel();
    const tutorDeps = {
      auth,
      db: appDb,
      model,
      clock,
      hasActiveTestAttempt: async () => false,
      hasActiveMockExam: (learnerId: string) =>
        hasActiveMockExamSession(appDb, learnerId, clock, catalog),
      resolveLessonContext: async () => ({
        contextPrefix: "lesson",
        validTargets: { nodeIds: [], fileIds: [], presetIds: [], maxStepIndex: 0 },
      }),
      resolveTestDebriefContext: async () => null,
      resolveMockDebriefContext: async (learnerId: string, mockSessionId: string) => {
        const res = await handleMockExamSessionGet(mockSessionId, {
          ...mockDeps,
          auth: fakeAuth({ ...identity }),
        });
        if (res.status !== 200) return null;
        const body = (await res.json()) as { status: string };
        if (body.status === "in_progress") return { status: "in_progress" as const };
        expect(learnerId.length).toBeGreaterThan(0);
        return { status: "submitted" as const, contextPrefix: "Mock Exam Debrief Canon" };
      },
    };

    const tutorGetLocked = await handleTutorSessionGet(
      new NextRequest(
        `http://localhost/api/tutor/sessions?scopeType=mock_debrief&mockSessionId=${started.sessionId}`,
      ),
      tutorDeps,
    );
    expect(tutorGetLocked.status).toBe(200);
    expect(await tutorGetLocked.json()).toMatchObject({
      locked: true,
      reason: "active_mock_exam",
    });

    const forgedPost = await handleTutorMessagePost(
      new NextRequest("http://localhost/api/tutor/messages", {
        method: "POST",
        body: JSON.stringify({
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          message: "Give me the answer",
        }),
      }),
      tutorDeps,
    );
    expect(forgedPost.status).toBe(409);
    expect(await forgedPost.json()).toMatchObject({ error: "tutor_locked_active_mock" });
    expect(calls).toHaveLength(0);

    // Submit mock exam -> mock_debrief Tutor unlocks with ZERO Widget tools!
    const submitRes = await handleMockExamSubmit(started.sessionId, "submit", mockDeps);
    expect(submitRes.status).toBe(200);
    expect(submitRes.headers.get("cache-control")).toBe("no-store");

    const debriefPost = await handleTutorMessagePost(
      new NextRequest("http://localhost/api/tutor/messages", {
        method: "POST",
        body: JSON.stringify({
          scopeType: "mock_debrief",
          mockSessionId: started.sessionId,
          message: "Debrief question 1 please",
        }),
      }),
      tutorDeps,
    );
    expect(debriefPost.status).toBe(200);
    const sseText = await debriefPost.text();
    expect(sseText).toContain("Debrief guidance ready.");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.tools).toEqual([]);
  });
});
