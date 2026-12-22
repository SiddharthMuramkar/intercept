import http from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthPort } from "@/core/ports/auth";
import { VirtualClock } from "@/core/ports/clock";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import type { TutorClientStreamEvent } from "@/core/tutor/types";
import { createDbClient, type DbClient } from "@/db/client";
import { resolveOrCreateLearner, withLearnerTx } from "@/db/rls";
import { concepts, lessons, testAttempts, topics, tutorMessages } from "@/db/schema";
import { consumeTutorSseStream, parseSseBuffer } from "@/features/tutor/tutor-stream-client";
import {
  handleTutorMessagePost,
  handleTutorSessionClose,
  handleTutorSessionGet,
} from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import type { WidgetValidTargets } from "@/widgets/contract";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function fakeAuth(userId: string | null): AuthPort {
  return {
    async getAuthenticatedIdentity() {
      if (!userId) return null;
      return {
        workosUserId: userId,
        email: `${userId}@example.com`,
        emailVerified: true,
        firstName: "Test",
        lastName: "Learner",
      };
    },
    async getSignInUrl() {
      return "https://auth.example.com/sign-in";
    },
  };
}

const VALID_TARGETS: WidgetValidTargets = {
  nodeIds: ["node_stop_reason_router"],
  fileIds: ["agent-loop.ts"],
  presetIds: ["reset", "broken", "reference_fix"],
  maxStepIndex: 4,
};

describe("Tutor API route handlers & client SSE stream parser", () => {
  let pg: EphemeralPg18;
  let admin: DbClient;
  let app: DbClient;
  let lithosServer: http.Server;
  let lithosBaseUrl: string;
  let learnerId: string;
  const capturedBodies: Record<string, unknown>[] = [];
  let responseMode: "normal" | "widget_cmd" | "length_empty" = "normal";

  beforeAll(async () => {
    pg = await startEphemeralPg18();
    admin = createDbClient(pg.adminUrl);
    app = createDbClient(pg.appUrl);

    const learner = await resolveOrCreateLearner(app.db, {
      workosUserId: "user_tutor_api_1",
      emailVerifiedAt: new Date("2026-12-22T00:00:00.000Z"),
    });
    learnerId = learner.learnerId;

    await admin.db
      .insert(topics)
      .values({
        topicId: "topic-1-agentic-architecture",
        sortOrder: 1,
        examDomain: 1,
        title: "Topic 1",
        status: "verified",
      })
      .onConflictDoNothing();
    await admin.db
      .insert(lessons)
      .values({
        lessonId: "lesson-1-1",
        topicId: "topic-1-agentic-architecture",
        sortOrder: 1,
        slug: "agentic-loops",
        title: "Agentic Loops",
        examDomain: 1,
        taskStatementId: "1.1",
        widgetEngineId: "agent-loop-stepper",
        contentHash: "hash1",
        status: "verified",
      })
      .onConflictDoNothing();
    await admin.db
      .insert(concepts)
      .values({
        conceptId: "d1.loop.stop_reason_control",
        examDomain: 1,
        taskStatementIds: ["1.1"],
        title: "stop_reason control",
        status: "verified",
      })
      .onConflictDoNothing();

    lithosServer = http.createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>;
      capturedBodies.push(body);
      const msgs = (body.messages ?? []) as Array<{ role?: string; content?: string }>;
      const hasToolMsg = msgs.some((m) => m.role === "tool");

      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8" });
      const send = (obj: unknown) =>
        res.write(`data: ${typeof obj === "string" ? obj : JSON.stringify(obj)}\n\n`);
      send({ choices: [{ index: 0, delta: { role: "assistant" } }] });
      send({ choices: [{ index: 0, delta: { reasoning_content: "TOP_SECRET_THOUGHT" } }] });

      if (responseMode === "length_empty") {
        send({ choices: [{ index: 0, delta: {}, finish_reason: "length" }] });
      } else if (responseMode === "widget_cmd" && !hasToolMsg) {
        send({
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: "call_api_1",
                    type: "function",
                    function: { name: "widget_set_step", arguments: '{"stepIndex":2}' },
                  },
                ],
              },
            },
          ],
        });
        send({ choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      } else {
        send({ choices: [{ index: 0, delta: { content: "Exam Canon (CCAR-F v1.2): " } }] });
        send({ choices: [{ index: 0, delta: { content: "branch on stop_reason." } }] });
        send({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
      }
      send({
        choices: [],
        usage: {
          prompt_tokens: 1500,
          completion_tokens: 120,
          total_tokens: 1620,
          prompt_tokens_details: { cached_tokens: 900 },
          completion_tokens_details: { reasoning_tokens: 80 },
        },
      });
      send("[DONE]");
      res.end();
    });
    await new Promise<void>((resolve) => lithosServer.listen(0, "127.0.0.1", resolve));
    const { port } = lithosServer.address() as AddressInfo;
    lithosBaseUrl = `http://127.0.0.1:${port}/v1`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => lithosServer.close(() => resolve()));
    await app?.close();
    await admin?.close();
    await pg?.stop();
  });

  function makeDeps(auth: AuthPort) {
    return {
      auth,
      db: app.db,
      model: createLithosAiAdapter({ apiKey: "sk-local", baseUrl: lithosBaseUrl }),
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: (id: string) => hasActiveTestAttempt(app.db, id),
      resolveLessonContext: async (lessonId: string) =>
        lessonId === "lesson-1-1"
          ? { contextPrefix: "Lesson 1.1 canon", validTargets: VALID_TARGETS }
          : null,
      resolveTestDebriefContext: async (_lid: string, attemptId: string) => ({
        status: "submitted" as const,
        contextPrefix: `Debrief for ${attemptId}`,
      }),
    };
  }

  it("parses fragmented SSE frames and strips any leaked reasoning_content field", () => {
    const first = parseSseBuffer('event: delta\ndata: {"type":"delta","text":"Hel');
    expect(first.events).toEqual([]);
    const second = parseSseBuffer(
      `${first.remainder}lo","reasoning_content":"LEAK"}\n\nevent: status\ndata: {"type":"status","phase":"streaming"}\n\n`,
    );
    expect(second.events).toEqual([
      { type: "delta", text: "Hello" },
      { type: "status", phase: "streaming" },
    ]);
    expect(second.remainder).toBe("");
  });

  it("rejects unauthenticated requests with JSON 401", async () => {
    const req = new NextRequest("http://localhost/api/tutor/messages", {
      method: "POST",
      body: JSON.stringify({
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "hi",
      }),
    });
    const res = await handleTutorMessagePost(req, makeDeps(fakeAuth(null)));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: "unauthenticated" });
  });

  it("streams SSE end-to-end, executes Widget command, replays reasoning_content on turn 2, never leaks reasoning to browser, and closes session cleanly", async () => {
    capturedBodies.length = 0;
    responseMode = "widget_cmd";

    const req1 = new NextRequest("http://localhost/api/tutor/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Jump to step 3.",
      }),
    });
    const res1 = await handleTutorMessagePost(req1, makeDeps(fakeAuth("user_tutor_api_1")));
    expect(res1.status).toBe(200);
    expect(res1.headers.get("content-type")).toContain("text/event-stream");

    const events1: TutorClientStreamEvent[] = [];
    await consumeTutorSseStream(res1, (ev) => events1.push(ev));
    expect(JSON.stringify(events1)).not.toContain("TOP_SECRET_THOUGHT");
    expect(events1.find((e) => e.type === "widget_command")).toMatchObject({
      command: { type: "setStep", stepIndex: 2 },
    });

    const sessionEvent = events1.find((e) => e.type === "session");
    expect(sessionEvent?.type).toBe("session");
    const sessionId = sessionEvent?.type === "session" ? sessionEvent.sessionId : "";

    // GET session returns clean transcript without reasoning_content.
    const getRes = await handleTutorSessionGet(
      new NextRequest(`http://localhost/api/tutor/sessions?scopeType=lesson&lessonId=lesson-1-1`),
      makeDeps(fakeAuth("user_tutor_api_1")),
    );
    expect(getRes.status).toBe(200);
    const getBody = await getRes.text();
    expect(getBody).not.toContain("TOP_SECRET_THOUGHT");
    expect(getBody).not.toContain("reasoningContent");

    // Turn 2 echoes exact reasoning_content from Turn 1 to LithosAI!
    responseMode = "normal";
    const req2 = new NextRequest("http://localhost/api/tutor/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sessionId,
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Thanks, explain more.",
      }),
    });
    const res2 = await handleTutorMessagePost(req2, makeDeps(fakeAuth("user_tutor_api_1")));
    const events2: TutorClientStreamEvent[] = [];
    await consumeTutorSseStream(res2, (ev) => events2.push(ev));
    expect(JSON.stringify(events2)).not.toContain("TOP_SECRET_THOUGHT");

    const lastWireMsgs = (capturedBodies[capturedBodies.length - 1]?.messages ?? []) as Array<{
      role: string;
      reasoning_content?: string;
    }>;
    expect(
      lastWireMsgs.some(
        (m) => m.role === "assistant" && m.reasoning_content === "TOP_SECRET_THOUGHT",
      ),
    ).toBe(true);

    // Explicit close prunes reasoning_content in real PG18.
    const closeRes = await handleTutorSessionClose(
      sessionId,
      makeDeps(fakeAuth("user_tutor_api_1")),
    );
    expect(closeRes.status).toBe(200);
    const rows = await withLearnerTx(app.db, learnerId, (tx) => tx.select().from(tutorMessages));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.reasoningContent === null)).toBe(true);

    // Forged POST to closed session fails with 409.
    const closedReq = new NextRequest("http://localhost/api/tutor/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sessionId,
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Reopen?",
      }),
    });
    const closedRes = await handleTutorMessagePost(
      closedReq,
      makeDeps(fakeAuth("user_tutor_api_1")),
    );
    expect(closedRes.status).toBe(409);
  });

  it("fails closed with 409 even on forged POST while a Test attempt is in_progress", async () => {
    const [attempt] = await withLearnerTx(app.db, learnerId, (tx) =>
      tx
        .insert(testAttempts)
        .values({
          learnerId,
          lessonId: "lesson-1-1",
          status: "in_progress",
          itemIds: ["item-test-1-1-01"],
          optionOrders: {},
          itemCount: 1,
        })
        .returning(),
    );

    const req = new NextRequest("http://localhost/api/tutor/messages", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        scopeType: "lesson",
        lessonId: "lesson-1-1",
        message: "Give me the answer to Q1",
      }),
    });
    const res = await handleTutorMessagePost(req, makeDeps(fakeAuth("user_tutor_api_1")));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: "tutor_locked_active_test" });

    const getRes = await handleTutorSessionGet(
      new NextRequest("http://localhost/api/tutor/sessions?scopeType=lesson&lessonId=lesson-1-1"),
      makeDeps(fakeAuth("user_tutor_api_1")),
    );
    expect(await getRes.json()).toMatchObject({ locked: true });

    // Clean up attempt so other tests aren't affected.
    if (attempt) {
      await withLearnerTx(app.db, learnerId, (tx) =>
        tx
          .update(testAttempts)
          .set({ status: "submitted", submittedAt: new Date("2026-12-22T12:10:00.000Z") })
          .where(eq(testAttempts.attemptId, attempt.attemptId)),
      );
    }
  });
});
