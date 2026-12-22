import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import { createDbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import {
  concepts,
  learnerConceptState,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  misconceptions,
} from "@/db/schema";
import {
  handleConceptResetPost,
  handleMemoryGet,
  handleMisconceptionDismissPost,
  handleMisconceptionResetPost,
} from "@/lib/api/memory-handler";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function fakeAuth(userId: string | null, emailVerified = true): AuthPort {
  return {
    async getAuthenticatedIdentity() {
      if (!userId) return null;
      return {
        workosUserId: userId,
        email: `${userId}@example.com`,
        emailVerified,
        firstName: "Test",
        lastName: "Learner",
      };
    },
    async getSignInUrl() {
      return "https://api.workos.com/login";
    },
  };
}

describe("Learner Memory API handlers (401 unauth, 404 cross-learner RLS, dismiss & reset)", () => {
  let pg: EphemeralPg18;
  let appClient: ReturnType<typeof createDbClient>;
  let adminClient: ReturnType<typeof createDbClient>;
  const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    appClient = createDbClient(pg.appUrl);
    adminClient = createDbClient(pg.adminUrl);

    await adminClient.db
      .insert(concepts)
      .values({
        conceptId: "d1.loop.stop_reason_control",
        examDomain: 1,
        taskStatementIds: ["1.1"],
        title: "Branching agentic loops on stop_reason",
        status: "verified",
      })
      .onConflictDoNothing();

    await adminClient.db
      .insert(misconceptions)
      .values([
        {
          code: "MIS-LOOP-01",
          examDomain: 1,
          conceptId: "d1.loop.stop_reason_control",
          distractorArchetype: "DA-1",
          title: "Checks text instead of stop_reason",
          remediationHint: "Branch on stop_reason.",
          status: "verified",
        },
        {
          code: "MIS-LOOP-02",
          examDomain: 1,
          conceptId: "d1.loop.stop_reason_control",
          distractorArchetype: "DA-2",
          title: "Splits tool_result blocks",
          remediationHint: "Bundle tool_result blocks in one user message.",
          status: "verified",
        },
      ])
      .onConflictDoNothing();
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  it("returns 401 JSON when unauthenticated on all memory endpoints", async () => {
    const unauth = fakeAuth(null);
    const deps = { auth: unauth, db: appClient.db, clock };

    for (const res of [
      await handleMemoryGet(deps),
      await handleMisconceptionDismissPost("MIS-LOOP-01", deps),
      await handleMisconceptionResetPost("MIS-LOOP-01", deps),
      await handleConceptResetPost("d1.loop.stop_reason_control", deps),
    ]) {
      expect(res.status).toBe(401);
      expect(res.headers.get("content-type")).toContain("application/json");
      expect((await res.json()).error).toBe("unauthenticated");
    }
    // Keep unused import check happy if NextRequest is needed elsewhere
    expect(new NextRequest("http://127.0.0.1/api/memory").method).toBe("GET");
  });

  it("isolates dismiss/reset under RLS (404 cross-learner) and distinguishes assessment vs tutor_chat", async () => {
    const now = clock.now();
    const learnerA = await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_mem_api_a",
      emailVerifiedAt: now,
    });
    await resolveOrCreateLearner(appClient.db, {
      workosUserId: "user_mem_api_b",
      emailVerifiedAt: now,
    });

    await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) => {
      await tx.insert(learnerConceptState).values({
        learnerId: learnerA.learnerId,
        conceptId: "d1.loop.stop_reason_control",
        fsrsState: 2,
        stability: 5,
        stabilityFast: 3,
        difficulty: 5,
        reps: 2,
        lapses: 1,
        scheduledDays: 4,
        learningStep: 0,
        accuracyEma: 0.65,
        transferCount: 0,
        dueAt: new Date("2026-12-21T00:00:00.000Z"),
        lastReviewAt: new Date("2026-12-17T00:00:00.000Z"),
      });
      await tx.insert(learnerMisconceptions).values([
        {
          learnerId: learnerA.learnerId,
          code: "MIS-LOOP-01",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 2,
          streak: [],
          firstObservedAt: now,
          lastObservedAt: now,
        },
        {
          learnerId: learnerA.learnerId,
          code: "MIS-LOOP-02",
          status: "active",
          evidenceSource: "tutor_chat",
          observationCount: 1,
          streak: [],
          firstObservedAt: now,
          lastObservedAt: now,
        },
      ]);
    });

    const depsA = { auth: fakeAuth("user_mem_api_a"), db: appClient.db, clock };
    const depsB = { auth: fakeAuth("user_mem_api_b"), db: appClient.db, clock };

    // Learner B gets 404 attempting to dismiss/reset Learner A's memory entries!
    expect((await handleMisconceptionDismissPost("MIS-LOOP-01", depsB)).status).toBe(404);
    expect((await handleMisconceptionResetPost("MIS-LOOP-01", depsB)).status).toBe(404);
    expect((await handleConceptResetPost("d1.loop.stop_reason_control", depsB)).status).toBe(404);

    // Learner A sees both assessment and tutor_chat entries distinguished clearly
    const getRes = await handleMemoryGet(depsA);
    expect(getRes.status).toBe(200);
    const view = (await getRes.json()) as {
      domains: Array<{ examDomain: string }>;
      dueConcepts: Array<{ conceptId: string }>;
      misconceptions: Array<{ code: string; evidenceSource: string; status: string }>;
      upNextCards: Array<{ href: string }>;
    };
    expect(view.domains).toHaveLength(5);
    expect(view.dueConcepts.map((c) => c.conceptId)).toContain("d1.loop.stop_reason_control");
    expect(view.misconceptions.find((m) => m.code === "MIS-LOOP-01")?.evidenceSource).toBe(
      "assessment",
    );
    expect(view.misconceptions.find((m) => m.code === "MIS-LOOP-02")?.evidenceSource).toBe(
      "tutor_chat",
    );
    expect(view.upNextCards.length).toBeGreaterThanOrEqual(1);
    expect(view.upNextCards.length).toBeLessThanOrEqual(3);

    // Learner A dismisses MIS-LOOP-02 -> persisted as dismissed_by_learner + audit event
    const dismissRes = await handleMisconceptionDismissPost("MIS-LOOP-02", depsA);
    expect(dismissRes.status).toBe(200);
    expect((await dismissRes.json()).status).toBe("dismissed_by_learner");

    // Learner A resets MIS-LOOP-02 -> returns to active + audit event
    const resetRes = await handleMisconceptionResetPost("MIS-LOOP-02", depsA);
    expect(resetRes.status).toBe(200);
    expect((await resetRes.json()).status).toBe("active");

    // Learner A resets concept schedule -> reps reset to 0
    const conceptResetRes = await handleConceptResetPost("d1.loop.stop_reason_control", depsA);
    expect(conceptResetRes.status).toBe(200);
    expect((await conceptResetRes.json()).band).toBe("unseen");

    // Verify audit trail appended both events
    await withLearnerTx(appClient.db, learnerA.learnerId, async (tx) => {
      const events = await tx.select().from(learnerMisconceptionEvents);
      expect(events.map((e) => e.eventType)).toEqual(["dismissed", "reset"]);
    });
  });
});
