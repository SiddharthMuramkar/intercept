import { describe, expect, it } from "vitest";
import { VirtualClock } from "@/core/ports/clock";
import type {
  TutorCompletionRequest,
  TutorModelPort,
  TutorStreamEvent,
} from "@/core/ports/tutor-model";
import {
  TUTOR_MAX_TOOL_LOOP_STEPS,
  TUTOR_ROLLOVER_LEARNER_TURNS,
  TUTOR_ROLLOVER_PROMPT_TOKENS,
} from "@/core/tutor/constants";
import {
  type AppendTutorMessageInput,
  type CreateTutorSessionInput,
  type RolloverTutorSessionInput,
  scopeMatchesRow,
  type TutorSessionRepository,
} from "@/core/tutor/repository";
import { createTutorSessionService, TutorServiceError } from "@/core/tutor/session-service";
import type {
  TutorClientStreamEvent,
  TutorMessageRecord,
  TutorSessionRecord,
} from "@/core/tutor/types";
import type { WidgetStateSnapshot, WidgetValidTargets } from "@/widgets/contract";

class InMemoryTutorRepo implements TutorSessionRepository {
  sessions: TutorSessionRecord[] = [];
  messages: TutorMessageRecord[] = [];
  private idCounter = 0;

  private nextId(prefix: string): string {
    this.idCounter += 1;
    return `${prefix}-${this.idCounter}`;
  }

  async getSessionById(learnerId: string, tutorSessionId: string) {
    return (
      this.sessions.find((s) => s.learnerId === learnerId && s.tutorSessionId === tutorSessionId) ??
      null
    );
  }

  async getActiveSessionForScope(learnerId: string, scope: CreateTutorSessionInput["scope"]) {
    return (
      this.sessions.find(
        (s) => s.learnerId === learnerId && s.status === "active" && scopeMatchesRow(scope, s),
      ) ?? null
    );
  }

  async createSession(input: CreateTutorSessionInput) {
    const record: TutorSessionRecord = {
      tutorSessionId: this.nextId("sess"),
      learnerId: input.learnerId,
      scopeType: input.scope.scopeType,
      lessonId: input.scope.lessonId ?? null,
      attemptId: input.scope.attemptId ?? null,
      drillId: input.scope.drillId ?? null,
      drillItemId: input.scope.drillItemId ?? null,
      mockSessionId: input.scope.mockSessionId ?? null,
      status: "active",
      supersededBySessionId: null,
      rolloverSummary: input.rolloverSummary ?? null,
      frozenMemorySnapshot: input.frozenMemorySnapshot,
      learnerTurnCount: 0,
      lastPromptTokens: 0,
      reasoningPrunedAt: null,
      extractionStatus: "pending",
      extractionSkipReason: null,
      lastActivityAt: input.now,
      closedAt: null,
      createdAt: input.now,
    };
    this.sessions.push(record);
    return record;
  }

  async appendMessage(input: AppendTutorMessageInput) {
    const existing = this.messages.filter((m) => m.tutorSessionId === input.tutorSessionId);
    const record: TutorMessageRecord = {
      tutorMessageId: this.nextId("msg"),
      tutorSessionId: input.tutorSessionId,
      learnerId: input.learnerId,
      seq: existing.length + 1,
      role: input.role,
      content: input.content,
      reasoningContent: input.reasoningContent ?? null,
      toolCalls: input.toolCalls ? [...input.toolCalls] : null,
      toolCallId: input.toolCallId ?? null,
      widgetSnapshot: input.widgetSnapshot ?? null,
      escalatedFromSimplerView: input.escalatedFromSimplerView ?? false,
      ragChunks: input.ragChunks ? [...input.ragChunks] : null,
      citations: input.citations ? [...input.citations] : [],
      finishReason: input.finishReason ?? null,
      promptTokens: input.promptTokens ?? null,
      cachedTokens: input.cachedTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      reasoningTokens: input.reasoningTokens ?? null,
      estimatedCostMicroUsd: input.estimatedCostMicroUsd ?? null,
      createdAt: input.now,
    };
    this.messages.push(record);
    return record;
  }

  async listMessagesForSession(learnerId: string, tutorSessionId: string) {
    return this.messages
      .filter((m) => m.learnerId === learnerId && m.tutorSessionId === tutorSessionId)
      .sort((a, b) => a.seq - b.seq);
  }

  async updateSessionCounters(input: {
    learnerId: string;
    tutorSessionId: string;
    learnerTurnCount: number;
    lastPromptTokens: number;
    lastActivityAt: Date;
  }) {
    const idx = this.sessions.findIndex(
      (s) => s.learnerId === input.learnerId && s.tutorSessionId === input.tutorSessionId,
    );
    if (idx === -1) return null;
    const existing = this.sessions[idx];
    if (!existing) return null;
    const updated: TutorSessionRecord = {
      ...existing,
      learnerTurnCount: input.learnerTurnCount,
      lastPromptTokens: input.lastPromptTokens,
      lastActivityAt: input.lastActivityAt,
    };
    this.sessions[idx] = updated;
    return updated;
  }

  async closeSessionAndPruneReasoning(learnerId: string, tutorSessionId: string, now: Date) {
    const idx = this.sessions.findIndex(
      (s) => s.learnerId === learnerId && s.tutorSessionId === tutorSessionId,
    );
    if (idx === -1) return null;
    const existing = this.sessions[idx];
    if (!existing) return null;
    this.messages = this.messages.map((m) =>
      m.learnerId === learnerId && m.tutorSessionId === tutorSessionId
        ? { ...m, reasoningContent: null }
        : m,
    );
    const updated: TutorSessionRecord = {
      ...existing,
      status: "closed",
      closedAt: now,
      reasoningPrunedAt: now,
      lastActivityAt: now,
    };
    this.sessions[idx] = updated;
    return updated;
  }

  async rolloverSessionAndPruneReasoning(input: RolloverTutorSessionInput) {
    const idx = this.sessions.findIndex(
      (s) => s.learnerId === input.learnerId && s.tutorSessionId === input.oldSessionId,
    );
    if (idx === -1) throw new Error("missing old session");
    const oldOrig = this.sessions[idx];
    if (!oldOrig) throw new Error("missing old session");
    const newSession = await this.createSession({
      learnerId: input.learnerId,
      scope: {
        scopeType: oldOrig.scopeType,
        lessonId: oldOrig.lessonId,
        attemptId: oldOrig.attemptId,
        mockSessionId: oldOrig.mockSessionId,
      },
      frozenMemorySnapshot: input.newFrozenMemorySnapshot,
      rolloverSummary: input.rolloverSummary,
      now: input.now,
    });
    this.messages = this.messages.map((m) =>
      m.learnerId === input.learnerId && m.tutorSessionId === input.oldSessionId
        ? { ...m, reasoningContent: null }
        : m,
    );
    const oldSession: TutorSessionRecord = {
      ...oldOrig,
      status: "rolled_over",
      supersededBySessionId: newSession.tutorSessionId,
      closedAt: input.now,
      reasoningPrunedAt: input.now,
      lastActivityAt: input.now,
    };
    this.sessions[idx] = oldSession;
    return { oldSession, newSession };
  }

  async pruneInactiveReasoning() {
    return 0;
  }
}

function createScriptedModel(
  turns: TutorStreamEvent[][],
  captured: TutorCompletionRequest[] = [],
): TutorModelPort {
  let index = 0;
  return {
    async *streamCompletion(request) {
      captured.push(request);
      const events = turns[index] ?? [
        {
          type: "completed",
          content: "Fallback reply",
          reasoningContent: "Fallback thought",
          toolCalls: [],
          finishReason: "stop",
          usage: {
            promptTokens: 500,
            cachedTokens: 200,
            completionTokens: 20,
            reasoningTokens: 10,
            totalTokens: 520,
          },
        },
      ];
      index += 1;
      for (const ev of events) {
        yield ev;
      }
    },
    async completeJson() {
      return {
        content: '{"summary":"Compact summary."}',
        reasoningContent: null,
        toolCalls: [],
        finishReason: "stop",
        usage: null,
        httpStatus: 200,
        ttfbMs: 1,
        ttltMs: 1,
      };
    },
  };
}

const TARGETS: WidgetValidTargets = {
  nodeIds: ["node_stop_reason_router"],
  fileIds: ["agent-loop.ts"],
  presetIds: ["reset", "broken", "reference_fix"],
  maxStepIndex: 4,
};

const SNAPSHOT: WidgetStateSnapshot = {
  widgetId: "widget-lesson-1-1-agent-loop",
  engineKind: "agent-loop-stepper",
  mode: "lesson",
  stepIndex: 1,
  totalSteps: 5,
  activePreset: "broken",
  simplerViewActive: true,
  summary: "Loop stops on text.",
  metrics: { terminationMode: "text_presence" },
  brokenInvariants: [{ code: "STOP_REASON_GATE", message: "Checks text" }],
  diffFromInitial: [],
  recentActions: [],
  tutorPolicy: "full-coaching",
};

async function collect(stream: AsyncIterable<TutorClientStreamEvent>) {
  const out: TutorClientStreamEvent[] = [];
  for await (const ev of stream) out.push(ev);
  return out;
}

describe("Tutor session service", () => {
  it("fails closed when Learner has an active Test attempt", async () => {
    const repo = new InMemoryTutorRepo();
    const captured: TutorCompletionRequest[] = [];
    const service = createTutorSessionService({
      repo,
      model: createScriptedModel([], captured),
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => true,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    await expect(
      collect(
        service.streamTurn({
          learnerId: "l1",
          scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
          contextPrefix: "canon",
          validTargets: TARGETS,
          message: "Give me a hint!",
        }),
      ),
    ).rejects.toMatchObject({ code: "tutor_locked_active_test" });
    expect(captured).toHaveLength(0);
    expect(repo.sessions).toHaveLength(0);
  });

  it("executes allowlisted Widget tool call, replays verbatim reasoning_content, and hides reasoning from client SSE", async () => {
    const repo = new InMemoryTutorRepo();
    const captured: TutorCompletionRequest[] = [];
    const model = createScriptedModel(
      [
        [
          { type: "thinking_started" },
          {
            type: "completed",
            content: null,
            reasoningContent: "SECRET_REASONING_STEP_1",
            toolCalls: [
              {
                id: "call_step",
                type: "function",
                function: {
                  name: "widget_set_step",
                  arguments: '{"stepIndex":2,"reason":"Jump to tool executor"}',
                },
              },
            ],
            finishReason: "tool_calls",
            usage: {
              promptTokens: 1000,
              cachedTokens: 0,
              completionTokens: 100,
              reasoningTokens: 80,
              totalTokens: 1100,
            },
          },
        ],
        [
          { type: "thinking_started" },
          { type: "content_delta", text: "Notice " },
          { type: "content_delta", text: "how stop_reason drives execution." },
          {
            type: "completed",
            content: "Notice how stop_reason drives execution.",
            reasoningContent: "SECRET_REASONING_STEP_2",
            toolCalls: [],
            finishReason: "stop",
            usage: {
              promptTokens: 1200,
              cachedTokens: 900,
              completionTokens: 60,
              reasoningTokens: 30,
              totalTokens: 1260,
            },
          },
        ],
      ],
      captured,
    );

    const service = createTutorSessionService({
      repo,
      model,
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const events = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "Lesson 1.1 canon",
        validTargets: TARGETS,
        message: "Show me step 3.",
        widgetSnapshot: SNAPSHOT,
        escalatedFromSimplerView: true,
      }),
    );

    // Client never sees reasoning_content anywhere!
    expect(JSON.stringify(events)).not.toContain("SECRET_REASONING");
    expect(events.find((e) => e.type === "widget_command")).toEqual({
      type: "widget_command",
      callId: "call_step",
      command: { type: "setStep", stepIndex: 2, reason: "Jump to tool executor" },
      label: "Jump to tool executor",
    });
    expect(events.find((e) => e.type === "completed")).toMatchObject({
      type: "completed",
      truncated: false,
      learnerTurnCount: 1,
    });

    // Step 2 replayed exact reasoning_content + tool_calls + tool result!
    const step2Msgs = captured[1]?.messages ?? [];
    expect(
      step2Msgs.some(
        (m) => m.role === "assistant" && m.reasoning_content === "SECRET_REASONING_STEP_1",
      ),
    ).toBe(true);
    expect(step2Msgs.some((m) => m.role === "tool" && m.tool_call_id === "call_step")).toBe(true);
  });

  it("blocks Widget mutations during post-submission Test debriefs even if model emits a tool call", async () => {
    const repo = new InMemoryTutorRepo();
    const captured: TutorCompletionRequest[] = [];
    const model = createScriptedModel(
      [
        [
          {
            type: "completed",
            content: null,
            reasoningContent: "try mutating widget",
            toolCalls: [
              {
                id: "call_bad",
                type: "function",
                function: { name: "widget_set_step", arguments: '{"stepIndex":2}' },
              },
            ],
            finishReason: "tool_calls",
            usage: {
              promptTokens: 500,
              cachedTokens: 0,
              completionTokens: 20,
              reasoningTokens: 10,
              totalTokens: 520,
            },
          },
        ],
        [
          { type: "content_delta", text: "Explaining from debrief only." },
          {
            type: "completed",
            content: "Explaining from debrief only.",
            reasoningContent: "ok",
            toolCalls: [],
            finishReason: "stop",
            usage: {
              promptTokens: 600,
              cachedTokens: 400,
              completionTokens: 20,
              reasoningTokens: 10,
              totalTokens: 620,
            },
          },
        ],
      ],
      captured,
    );

    const service = createTutorSessionService({
      repo,
      model,
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const events = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "test_debrief", attemptId: "attempt-1" },
        contextPrefix: "Debrief context",
        validTargets: TARGETS,
        message: "Why was option B wrong?",
      }),
    );

    expect(captured[0]?.tools).toEqual([]);
    expect(events.some((e) => e.type === "widget_command")).toBe(false);
    expect(captured[1]?.messages.find((m) => m.role === "tool")?.content).toContain(
      "widget_mutations_disabled",
    );
  });

  it("bounds runaway tool call loops at TUTOR_MAX_TOOL_LOOP_STEPS", async () => {
    const repo = new InMemoryTutorRepo();
    const loopTurn: TutorStreamEvent[] = [
      {
        type: "completed",
        content: null,
        reasoningContent: "loop",
        toolCalls: [
          {
            id: "call_loop",
            type: "function",
            function: { name: "widget_set_step", arguments: '{"stepIndex":1}' },
          },
        ],
        finishReason: "tool_calls",
        usage: {
          promptTokens: 400,
          cachedTokens: 0,
          completionTokens: 20,
          reasoningTokens: 10,
          totalTokens: 420,
        },
      },
    ];
    const captured: TutorCompletionRequest[] = [];
    const model = createScriptedModel(
      Array.from({ length: TUTOR_MAX_TOOL_LOOP_STEPS + 3 }, () => loopTurn),
      captured,
    );
    const service = createTutorSessionService({
      repo,
      model,
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const events = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "canon",
        validTargets: TARGETS,
        message: "loop forever",
      }),
    );

    expect(captured).toHaveLength(TUTOR_MAX_TOOL_LOOP_STEPS);
    expect(events.find((e) => e.type === "error")).toMatchObject({
      code: "tool_loop_limit_exceeded",
    });
  });

  it("handles empty vs partial finish_reason === 'length' safely without persisting runaway empty reasoning", async () => {
    const repo = new InMemoryTutorRepo();
    const model = createScriptedModel([
      [
        { type: "thinking_started" },
        {
          type: "completed",
          content: null,
          reasoningContent: null,
          toolCalls: [],
          finishReason: "length",
          usage: {
            promptTokens: 500,
            cachedTokens: 0,
            completionTokens: 32768,
            reasoningTokens: 32768,
            totalTokens: 33268,
          },
        },
      ],
      [
        { type: "content_delta", text: "Partial answer..." },
        {
          type: "completed",
          content: "Partial answer...",
          reasoningContent: "brief reasoning",
          toolCalls: [],
          finishReason: "length",
          usage: {
            promptTokens: 500,
            cachedTokens: 200,
            completionTokens: 32768,
            reasoningTokens: 32000,
            totalTokens: 33268,
          },
        },
      ],
    ]);

    const service = createTutorSessionService({
      repo,
      model,
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    // Empty length truncation: NO assistant message persisted, retryable error emitted.
    const emptyEvents = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "canon",
        validTargets: TARGETS,
        message: "too long empty",
      }),
    );
    expect(emptyEvents.find((e) => e.type === "error")).toMatchObject({
      code: "length_truncated_empty",
      retryable: true,
    });
    expect(repo.messages.filter((m) => m.role === "assistant")).toHaveLength(0);
    expect(repo.sessions[0]?.learnerTurnCount).toBe(0);

    // Partial length truncation: partial content persisted, truncated: true emitted.
    const partialEvents = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "canon",
        validTargets: TARGETS,
        message: "partial ok",
      }),
    );
    expect(partialEvents.find((e) => e.type === "completed")).toMatchObject({
      type: "completed",
      truncated: true,
      finishReason: "length",
    });
    expect(repo.messages.filter((m) => m.role === "assistant")).toHaveLength(1);
    expect(repo.sessions[0]?.learnerTurnCount).toBe(1);
  });

  it("auto-compacts and rolls over at 120K prompt tokens or 20 Learner turns, nulling reasoning_content", async () => {
    const repo = new InMemoryTutorRepo();
    const memoryVersions = [
      '{"concepts":[{"band":"fragile","bucket":"due_now","id":"c1"}],"misconceptions":[]}',
      '{"concepts":[{"band":"developing","bucket":"fresh","id":"c1"}],"misconceptions":[]}',
    ];
    let memoryCalls = 0;

    // Hit 120K token threshold on turn 1
    const model = createScriptedModel([
      [
        { type: "content_delta", text: "Deep dive complete." },
        {
          type: "completed",
          content: "Deep dive complete.",
          reasoningContent: "Huge reasoning to prune on rollover",
          toolCalls: [],
          finishReason: "stop",
          usage: {
            promptTokens: TUTOR_ROLLOVER_PROMPT_TOKENS,
            cachedTokens: 80_000,
            completionTokens: 100,
            reasoningTokens: 60,
            totalTokens: TUTOR_ROLLOVER_PROMPT_TOKENS + 100,
          },
        },
      ],
    ]);

    const service = createTutorSessionService({
      repo,
      model,
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () =>
        memoryVersions[Math.min(memoryCalls++, memoryVersions.length - 1)] ?? "",
    });

    const events = await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "canon",
        validTargets: TARGETS,
        message: "Big context question",
      }),
    );

    const completed = events.find((e) => e.type === "completed");
    expect(completed?.type === "completed" && completed.rolledOverToSessionId).toBeTruthy();
    expect(repo.sessions).toHaveLength(2);
    expect(repo.sessions[0]?.status).toBe("rolled_over");
    expect(repo.sessions[0]?.reasoningPrunedAt).not.toBeNull();
    expect(repo.messages.every((m) => m.reasoningContent === null)).toBe(true);
    expect(repo.sessions[1]?.status).toBe("active");
    expect(repo.sessions[1]?.frozenMemorySnapshot).toBe(memoryVersions[1]);
    expect(repo.sessions[1]?.rolloverSummary).toBeTruthy();

    // Also verify 20-turn rollover threshold
    const turnRepo = new InMemoryTutorRepo();
    const s = await turnRepo.createSession({
      learnerId: "l1",
      scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-22T12:00:00.000Z"),
    });
    await turnRepo.updateSessionCounters({
      learnerId: "l1",
      tutorSessionId: s.tutorSessionId,
      learnerTurnCount: TUTOR_ROLLOVER_LEARNER_TURNS - 1,
      lastPromptTokens: 2000,
      lastActivityAt: new Date("2026-12-22T12:00:00.000Z"),
    });

    const turnService = createTutorSessionService({
      repo: turnRepo,
      model: createScriptedModel([]),
      clock: new VirtualClock(new Date("2026-12-22T12:01:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const turn20Events = await collect(
      turnService.streamTurn({
        learnerId: "l1",
        sessionId: s.tutorSessionId,
        scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
        contextPrefix: "canon",
        validTargets: TARGETS,
        message: "Turn 20!",
      }),
    );
    expect(turn20Events.find((e) => e.type === "completed")).toMatchObject({
      learnerTurnCount: TUTOR_ROLLOVER_LEARNER_TURNS,
      rolledOverToSessionId: expect.any(String),
    });
  });

  it("rejects turns targeting an explicitly closed session", async () => {
    const repo = new InMemoryTutorRepo();
    const s = await repo.createSession({
      learnerId: "l1",
      scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      now: new Date("2026-12-22T12:00:00.000Z"),
    });
    await repo.closeSessionAndPruneReasoning(
      "l1",
      s.tutorSessionId,
      new Date("2026-12-22T12:05:00.000Z"),
    );

    const service = createTutorSessionService({
      repo,
      model: createScriptedModel([]),
      clock: new VirtualClock(new Date("2026-12-22T12:06:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    await expect(
      collect(
        service.streamTurn({
          learnerId: "l1",
          sessionId: s.tutorSessionId,
          scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
          contextPrefix: "canon",
          validTargets: TARGETS,
          message: "Reopen?",
        }),
      ),
    ).rejects.toThrow(TutorServiceError);
  });

  it("enables live official-docs search tools in debriefs while keeping Widget tools strictly disabled, and replays persisted ragChunks byte-identically", async () => {
    const repo = new InMemoryTutorRepo();
    const captured: TutorCompletionRequest[] = [];
    const ragResults = [
      {
        chunk: {
          id: "c1",
          sourceKind: "cached_official_docs" as const,
          sourceKey: "stop-reasons",
          docVersion: "v1",
          title: "Handling stop reasons",
          url: "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
          license: "Anthropic",
          attribution: "Anthropic docs",
          examDomain: 1,
          taskStatement: "1.1",
          headingPath: "Tool use",
          contextPrefix: "",
          body: "Branch on stop_reason rather than text presence.",
          codeIdentifiers: ["stop_reason"],
          contentHash: "hash-c1",
          verifiedAt: "2026-12-01",
        },
        rrfScore: 0.9,
        matchedLegs: ["fts_en" as const],
      },
    ];
    let turnNum = 0;
    const service = createTutorSessionService({
      repo,
      model: createScriptedModel([], captured),
      clock: new VirtualClock(new Date("2026-12-22T12:00:00.000Z")),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
      ragRetriever: {
        async retrieve() {
          turnNum += 1;
          return {
            hits: turnNum === 1 ? ragResults : [],
            citations: [],
            mode: "hybrid" as const,
            fallbackNotice: null,
          };
        },
      },
      searchPort: {
        async searchOfficialDocs() {
          return { results: [], httpStatus: 200, latencyMs: 1 };
        },
        async readDocPages() {
          return { results: [], errors: [], httpStatus: 200, latencyMs: 1 };
        },
      },
    });

    await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "test_debrief", attemptId: "att-1" },
        contextPrefix: "Debrief canon",
        validTargets: null,
        message: "Explain stop_reason.",
      }),
    );
    await collect(
      service.streamTurn({
        learnerId: "l1",
        scope: { scopeType: "test_debrief", attemptId: "att-1" },
        contextPrefix: "Debrief canon",
        validTargets: null,
        message: "Follow-up question.",
      }),
    );

    const toolNames = (captured[0]?.tools ?? []).map((t) => t.function.name);
    expect(toolNames).toEqual(["search_official_docs", "read_doc_page"]);
    expect(toolNames.some((n) => n.startsWith("widget_"))).toBe(false);

    // Turn 1's formatted wire message (index 3) must be byte-identical inside Turn 2's request!
    expect(captured[1]?.messages[3]).toEqual(captured[0]?.messages[3]);
    expect(captured[1]?.messages[3]?.content).toContain("Branch on stop_reason");
  });
});
