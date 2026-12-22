import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { createDbClient, type DbClient } from "@/db/client";
import { syncCurriculumToDatabase } from "@/db/sync/curriculum-sync";
import {
  handleAttemptFlagPatch,
  handleAttemptGet,
  handleAttemptStart,
  handleAttemptSubmit,
} from "@/lib/api/test-attempts-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function authFor(workosUserId: string | null): AuthPort {
  const identity: AuthenticatedIdentity | null = workosUserId
    ? { workosUserId, email: `${workosUserId}@example.com`, emailVerified: true }
    : null;
  return {
    async getAuthenticatedIdentity() {
      return identity;
    },
    async getSignInUrl() {
      return "https://example.invalid/sign-in";
    },
  };
}

function jsonRequest(url: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${url}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("Test attempt HTTP handlers (real PG18, fake auth)", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let data: Awaited<ReturnType<typeof loadFullCurriculum>>;
  const clock = new VirtualClock(new Date("2026-06-01T10:00:00.000Z"));
  const catalog = getStaticAssessmentCatalog();

  const deps = (user: string | null) => ({
    auth: authFor(user),
    db: app.db,
    clock,
    catalog,
  });

  type StartedBody = {
    attemptId: string;
    status: string;
    items: { itemId: string; options: Record<string, string> }[];
  };

  async function start(user: string): Promise<StartedBody> {
    const res = await handleAttemptStart(
      jsonRequest("/api/tests/attempts", { lessonId: "lesson-1-1" }),
      deps(user),
    );
    expect(res.status).toBe(200);
    return (await res.json()) as StartedBody;
  }

  function correctAnswers(body: StartedBody) {
    return body.items.map((item) => {
      const key = data.keyByItemId.get(item.itemId);
      const publicItem = data.items.find((i) => i.itemId === item.itemId);
      const text = publicItem?.options[key?.correctOption ?? "A"];
      const selected = Object.entries(item.options).find(([, value]) => value === text)?.[0];
      return { itemId: item.itemId, selected, flagged: false };
    });
  }

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_attempt_handlers" });
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);
    data = await loadFullCurriculum();
    await syncCurriculumToDatabase(admin.db, data);
  });

  afterAll(async () => {
    await app?.close();
    await admin?.close();
    await pg?.stop();
  });

  it("rejects unauthenticated callers with 401 JSON and no-store", async () => {
    const res = await handleAttemptStart(
      jsonRequest("/api/tests/attempts", { lessonId: "lesson-1-1" }),
      deps(null),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ error: "unauthenticated" });
  });

  it("never leaks keys, rationales or Misconception tags before submission", async () => {
    const res = await handleAttemptStart(
      jsonRequest("/api/tests/attempts", { lessonId: "lesson-1-1" }),
      deps("user_leak_check"),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const startText = await res.text();
    const body = JSON.parse(startText) as StartedBody;
    const getRes = await handleAttemptGet(body.attemptId, deps("user_leak_check"));
    const getText = await getRes.text();

    for (const text of [startText, getText]) {
      expect(text).not.toMatch(
        /correctOption|winningRationale|distractorRationales|MIS-|rationale/i,
      );
      for (const key of data.keys) {
        expect(text).not.toContain(key.winningRationale.slice(0, 40));
        for (const rationale of Object.values(key.distractorRationales)) {
          expect(text).not.toContain(rationale.slice(0, 40));
        }
      }
    }
    expect(body.status).toBe("in_progress");
    expect(body.items).toHaveLength(4);
  });

  it("validates bodies and identifiers", async () => {
    const user = "user_validation";
    const badBody = await handleAttemptStart(
      jsonRequest("/api/tests/attempts", "{nope"),
      deps(user),
    );
    expect(badBody.status).toBe(400);
    const badLesson = await handleAttemptStart(
      jsonRequest("/api/tests/attempts", { lessonId: "lesson-9-9" }),
      deps(user),
    );
    expect(badLesson.status).toBe(404);

    expect((await handleAttemptGet("not-a-uuid", deps(user))).status).toBe(404);
    expect(
      (await handleAttemptGet("00000000-0000-4000-8000-000000000000", deps(user))).status,
    ).toBe(404);

    const started = await start(user);
    const emptySubmit = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, { answers: [] }),
      started.attemptId,
      deps(user),
    );
    expect(emptySubmit.status).toBe(422);
    const malformed = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, { answers: [{ itemId: 1 }] }),
      started.attemptId,
      deps(user),
    );
    expect(malformed.status).toBe(400);
  });

  it("submits, reveals A–D rationales, and serves the same debrief on re-read", async () => {
    const user = "user_submit";
    const started = await start(user);
    const res = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, {
        answers: correctAnswers(started),
      }),
      started.attemptId,
      deps(user),
    );
    expect(res.status).toBe(200);
    const debrief = (await res.json()) as {
      status: string;
      correctCount: number;
      lessonHref: string;
      items: { optionRationales: Record<string, string> }[];
    };
    expect(debrief.status).toBe("submitted");
    expect(debrief.correctCount).toBe(4);
    expect(debrief.lessonHref).toBe("/learn/lesson-1-1?from=test#lesson-widget");
    for (const item of debrief.items) {
      expect(Object.keys(item.optionRationales).sort()).toEqual(["A", "B", "C", "D"]);
    }

    const reread = await handleAttemptGet(started.attemptId, deps(user));
    expect(await reread.json()).toEqual(debrief);

    const again = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, {
        answers: correctAnswers(started),
      }),
      started.attemptId,
      deps(user),
    );
    expect(again.status).toBe(409);
  });

  it("persists mid-attempt Flag for Review via PATCH and enforces ownership, item membership, and in_progress status", async () => {
    const user = "user_flag_persist";
    const started = await start(user);
    const firstItemId = started.items[0]?.itemId;
    if (!firstItemId) throw new Error("Missing first item");

    const patch = (attemptId: string, body: unknown, actor: string | null = user) =>
      handleAttemptFlagPatch(
        new NextRequest(`http://localhost/api/tests/attempts/${attemptId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }),
        attemptId,
        deps(actor),
      );

    expect(
      (await patch(started.attemptId, { itemId: firstItemId, flagged: true }, null)).status,
    ).toBe(401);
    expect(
      (await patch(started.attemptId, { itemId: firstItemId, flagged: true }, "user_intruder"))
        .status,
    ).toBe(404);
    expect(
      (await patch(started.attemptId, { itemId: "item-not-in-attempt", flagged: true })).status,
    ).toBe(422);

    const setRes = await patch(started.attemptId, { itemId: firstItemId, flagged: true });
    expect(setRes.status).toBe(200);
    expect(await setRes.json()).toEqual({
      attemptId: started.attemptId,
      itemId: firstItemId,
      flagged: true,
      flaggedItemIds: [firstItemId],
    });

    const resumed = await handleAttemptGet(started.attemptId, deps(user));
    expect((await resumed.json()).flaggedItemIds).toEqual([firstItemId]);

    const unsetRes = await patch(started.attemptId, { itemId: firstItemId, flagged: false });
    expect(unsetRes.status).toBe(200);
    expect((await unsetRes.json()).flaggedItemIds).toEqual([]);

    const submitRes = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, {
        answers: correctAnswers(started),
      }),
      started.attemptId,
      deps(user),
    );
    expect(submitRes.status).toBe(200);
    expect((await patch(started.attemptId, { itemId: firstItemId, flagged: true })).status).toBe(
      409,
    );
  });

  it("hides another Learner's attempt behind 404", async () => {
    const started = await start("user_owner");
    const res = await handleAttemptGet(started.attemptId, deps("user_intruder"));
    expect(res.status).toBe(404);
    const submit = await handleAttemptSubmit(
      jsonRequest(`/api/tests/attempts/${started.attemptId}/submit`, {
        answers: correctAnswers(started),
      }),
      started.attemptId,
      deps("user_intruder"),
    );
    expect(submit.status).toBe(404);
  });
});
