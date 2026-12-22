import { describe, expect, it } from "vitest";
import { VirtualClock } from "@/core/ports/clock";
import type { SearchPort } from "@/core/ports/search";
import type {
  TutorCompletionRequest,
  TutorModelPort,
  TutorStreamEvent,
} from "@/core/ports/tutor-model";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import type { RagPromptChunk, RagRetrieverPort } from "@/core/rag/types";
import { buildTutorMessages, STATIC_TUTOR_SYSTEM_PROMPT } from "@/core/tutor/prompt-builder";
import {
  type AppendTutorMessageInput,
  type CreateTutorSessionInput,
  type RolloverTutorSessionInput,
  scopeMatchesRow,
  type TutorSessionRepository,
} from "@/core/tutor/repository";
import { createTutorSessionService } from "@/core/tutor/session-service";
import type {
  TutorClientStreamEvent,
  TutorMessageRecord,
  TutorSessionRecord,
} from "@/core/tutor/types";
import { OFFICIAL_EXAM_GUIDE_V1_2_URL } from "@/curriculum/registries";
import type { WidgetValidTargets } from "@/widgets/contract";

class InMemoryTutorRepo implements TutorSessionRepository {
  sessions: TutorSessionRecord[] = [];
  messages: TutorMessageRecord[] = [];
  private seq = 0;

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
    const rec: TutorSessionRecord = {
      tutorSessionId: `sess-${++this.seq}`,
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
    this.sessions.push(rec);
    return rec;
  }
  async appendMessage(input: AppendTutorMessageInput) {
    const existing = this.messages.filter((m) => m.tutorSessionId === input.tutorSessionId);
    const rec: TutorMessageRecord = {
      tutorMessageId: `msg-${++this.seq}`,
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
      citations: input.citations ? [...input.citations] : [],
      finishReason: input.finishReason ?? null,
      promptTokens: input.promptTokens ?? null,
      cachedTokens: input.cachedTokens ?? null,
      completionTokens: input.completionTokens ?? null,
      reasoningTokens: input.reasoningTokens ?? null,
      estimatedCostMicroUsd: input.estimatedCostMicroUsd ?? null,
      createdAt: input.now,
    };
    this.messages.push(rec);
    return rec;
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
  async closeSessionAndPruneReasoning() {
    return null;
  }
  async rolloverSessionAndPruneReasoning(input: RolloverTutorSessionInput) {
    const oldSession = this.sessions.find((s) => s.tutorSessionId === input.oldSessionId);
    if (!oldSession) throw new Error("missing");
    const newSession = await this.createSession({
      learnerId: input.learnerId,
      scope: { scopeType: oldSession.scopeType, lessonId: oldSession.lessonId },
      frozenMemorySnapshot: input.newFrozenMemorySnapshot,
      rolloverSummary: input.rolloverSummary,
      now: input.now,
    });
    return { oldSession, newSession };
  }
  async pruneInactiveReasoning() {
    return 0;
  }
}

const VALID_TARGETS: WidgetValidTargets = {
  nodeIds: ["gate"],
  fileIds: ["loop.ts"],
  presetIds: ["reset"],
  maxStepIndex: 4,
};

function scriptedModel(
  steps: Array<TutorStreamEvent[]>,
  capturedRequests: TutorCompletionRequest[],
): TutorModelPort {
  let cursor = 0;
  return {
    async *streamCompletion(request) {
      capturedRequests.push(request);
      const events = steps[cursor] ?? [];
      cursor += 1;
      for (const ev of events) yield ev;
    },
    async completeJson() {
      throw new Error("unused");
    },
  };
}

describe("Tutor + Hybrid RAG + Parallel live search integration", () => {
  it("keeps STATIC_TUTOR_SYSTEM_PROMPT, context prefix, and frozen memory byte-identical while injecting RAG chunks strictly at latest Learner turn tail", () => {
    const ragTurn1: RagPromptChunk[] = [
      {
        sourceBadge: "Exam Guide v1.2",
        title: "Domain 1 Overview",
        headingPath: "D1 > Task 1.1",
        url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
        verifiedAt: "2026-12-21",
        excerpt: "Branch on stop_reason rather than prose sentinels.",
      },
    ];
    const ragTurn2: RagPromptChunk[] = [
      {
        sourceBadge: "Cached Official Docs",
        title: "Claude Code Hooks",
        headingPath: "PreToolUse",
        url: "https://code.claude.com/docs/en/hooks",
        verifiedAt: "2026-12-21",
        excerpt: "Exit code 2 blocks tool execution deterministically.",
      },
    ];

    const msgsTurn1 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: "Lesson 1.1 canon",
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      rolloverSummary: null,
      history: [],
      latestUserMessage: "How does stop_reason work?",
      ragChunks: ragTurn1,
    });

    const msgsTurn2 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: "Lesson 1.1 canon",
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      rolloverSummary: null,
      history: [
        { role: "user", content: "How does stop_reason work?" },
        { role: "assistant", content: "Inspect stop_reason.", reasoningContent: "turn1-reason" },
      ],
      latestUserMessage: "What about PreToolUse?",
      ragChunks: ragTurn2,
    });

    // Prefix 0..2 MUST be 100% byte-identical and contain zero RAG excerpts!
    expect(msgsTurn1[0]?.content).toBe(STATIC_TUTOR_SYSTEM_PROMPT);
    expect(msgsTurn2.slice(0, 3)).toEqual(msgsTurn1.slice(0, 3));
    expect(JSON.stringify(msgsTurn2.slice(0, -1))).not.toContain(
      "Exit code 2 blocks tool execution",
    );

    // Latest user turn tail carries Turn 2's RAG passage strictly at the end.
    const tail = msgsTurn2[msgsTurn2.length - 1];
    expect(tail?.role).toBe("user");
    expect(tail?.content).toContain("What about PreToolUse?");
    expect(tail?.content).toContain("Exit code 2 blocks tool execution");
    expect(tail?.content).toContain("Cached Official Docs");
  });

  it("injects local RAG at tail, executes search_official_docs with cap & allowlist, emits citations SSE, and persists citations in lesson scope", async () => {
    const repo = new InMemoryTutorRepo();
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const capturedRequests: TutorCompletionRequest[] = [];
    const searchCalls: string[] = [];

    const ragRetriever: RagRetrieverPort = {
      async retrieve() {
        return {
          hits: [
            {
              chunk: {
                id: "1",
                sourceKind: "exam_guide",
                sourceKey: "exam-guide:v1.2:d1",
                docVersion: "1.2",
                title: "CCAR-F v1.2 Domain 1",
                url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
                license: "Anthropic",
                attribution: "Anthropic CCAR-F v1.2 Exam Guide",
                examDomain: 1,
                taskStatement: "1.1",
                headingPath: "D1 > Task 1.1",
                contextPrefix: "",
                body: "Use stop_reason to control agentic loop continuation.",
                codeIdentifiers: ["stop_reason"],
                contentHash: "h1",
                verifiedAt: "2026-12-21",
              },
              rrfScore: 0.032,
              matchedLegs: ["semantic", "fts_en"],
            },
          ],
          citations: [
            {
              id: "exam-guide:v1.2:d1",
              sourceType: "exam_guide",
              badge: "Exam Guide v1.2",
              title: "CCAR-F v1.2 Domain 1",
              url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
              verifiedAt: "2026-12-21",
              docVersion: "1.2",
            },
          ],
          mode: "hybrid",
          fallbackNotice: null,
        };
      },
    };

    const searchPort: SearchPort = {
      async searchOfficialDocs(input) {
        searchCalls.push(input.objective);
        return {
          results: [
            {
              url: "https://code.claude.com/docs/en/hooks",
              title: "Claude Code Hooks",
              excerpts: ["PreToolUse exit code 2 blocks calls."],
              publishDate: "2026-12-20",
            },
          ],
          httpStatus: 200,
          latencyMs: 20,
        };
      },
      async readDocPages() {
        return { results: [], errors: [], httpStatus: 200, latencyMs: 10 };
      },
    };

    const model = scriptedModel(
      [
        [
          { type: "thinking_started" },
          {
            type: "completed",
            content: null,
            reasoningContent: "Need live hooks doc check.",
            toolCalls: [
              {
                id: "call_s1",
                type: "function",
                function: {
                  name: "search_official_docs",
                  arguments: JSON.stringify({
                    objective: "Verify PreToolUse exit code",
                    search_queries: ["PreToolUse exit code"],
                  }),
                },
              },
            ],
            finishReason: "tool_calls",
            usage: {
              promptTokens: 500,
              cachedTokens: 0,
              completionTokens: 40,
              reasoningTokens: 20,
              totalTokens: 540,
            },
          },
        ],
        [
          {
            type: "content_delta",
            text: "Exam Canon (CCAR-F v1.2) + [Live Runtime]: exit code 2 blocks.",
          },
          {
            type: "completed",
            content: "Exam Canon (CCAR-F v1.2) + [Live Runtime]: exit code 2 blocks.",
            reasoningContent: "Done.",
            toolCalls: [],
            finishReason: "stop",
            usage: {
              promptTokens: 700,
              cachedTokens: 400,
              completionTokens: 30,
              reasoningTokens: 10,
              totalTokens: 730,
            },
          },
        ],
      ],
      capturedRequests,
    );

    const service = createTutorSessionService({
      repo,
      model,
      clock,
      ragRetriever,
      searchPort,
      searchBreaker: new CircuitBreaker({ failureThreshold: 5, cooldownMs: 60_000, clock }),
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const events: TutorClientStreamEvent[] = [];
    for await (const ev of service.streamTurn({
      learnerId: "learner-1",
      scope: { scopeType: "lesson", lessonId: "lesson-1-1" },
      contextPrefix: "Lesson 1.1 canon",
      validTargets: VALID_TARGETS,
      message: "Check live PreToolUse exit code",
    })) {
      events.push(ev);
    }

    // Search tool was offered alongside Widget tools in lesson scope and executed once.
    expect(capturedRequests[0]?.tools?.map((t) => t.function.name)).toEqual(
      expect.arrayContaining(["widget_set_step", "search_official_docs", "read_doc_page"]),
    );
    expect(searchCalls).toHaveLength(1);

    // RAG passage injected strictly in the user turn tail (never in system prompt!)
    expect(capturedRequests[0]?.messages[0]?.content).toBe(STATIC_TUTOR_SYSTEM_PROMPT);
    expect(capturedRequests[0]?.messages[0]?.content).not.toContain("CCAR-F v1.2 Domain 1");
    expect(capturedRequests[0]?.messages.at(-1)?.content).toContain(
      "Use stop_reason to control agentic loop continuation.",
    );
    // Step 1 user turn stayed byte-identical to step 0 user turn for prefix caching!
    expect(capturedRequests[1]?.messages[3]).toEqual(capturedRequests[0]?.messages[3]);

    // Citations event emitted with BOTH local Exam Guide v1.2 AND Live Web citation!
    const citationsEvent = events.find((e) => e.type === "citations");
    expect(citationsEvent?.type).toBe("citations");
    if (citationsEvent?.type === "citations") {
      expect(citationsEvent.citations.map((c) => c.badge)).toEqual(["Exam Guide v1.2", "Live Web"]);
      expect(citationsEvent.fallbackNotice).toBeNull();
    }

    // Final assistant message persisted BOTH citations!
    const savedAssistant = [...repo.messages].reverse().find((m) => m.role === "assistant");
    expect(savedAssistant?.citations).toHaveLength(2);
  });

  it("enables live search tools (without Widget tools) during test_debrief and degrades smoothly with fallback notice when RAG fails", async () => {
    const repo = new InMemoryTutorRepo();
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const capturedRequests: TutorCompletionRequest[] = [];

    const failingRag: RagRetrieverPort = {
      async retrieve() {
        return {
          hits: [],
          citations: [],
          mode: "lexical_fallback",
          fallbackNotice: {
            scope: "embeddings",
            message:
              "Local semantic search unavailable — using keyword & code-identifier retrieval.",
          },
        };
      },
    };

    const service = createTutorSessionService({
      repo,
      model: scriptedModel(
        [
          [
            { type: "content_delta", text: "Debrief coaching." },
            {
              type: "completed",
              content: "Debrief coaching.",
              reasoningContent: null,
              toolCalls: [],
              finishReason: "stop",
              usage: null,
            },
          ],
        ],
        capturedRequests,
      ),
      clock,
      ragRetriever: failingRag,
      searchPort: {
        async searchOfficialDocs() {
          throw new Error("live search unavailable");
        },
        async readDocPages() {
          throw new Error("live extract unavailable");
        },
      },
      hasActiveTestAttempt: async () => false,
      loadMemorySnapshot: async () => '{"concepts":[],"misconceptions":[]}',
    });

    const events: TutorClientStreamEvent[] = [];
    for await (const ev of service.streamTurn({
      learnerId: "learner-1",
      scope: { scopeType: "test_debrief", attemptId: "11111111-1111-4111-8111-111111111111" },
      contextPrefix: "Debrief context",
      validTargets: null,
      message: "Why was A wrong?",
    })) {
      events.push(ev);
    }

    const offeredToolNames = (capturedRequests[0]?.tools ?? []).map((t) => t.function.name);
    expect(offeredToolNames).toEqual(["search_official_docs", "read_doc_page"]);
    expect(offeredToolNames.some((name) => name.startsWith("widget_"))).toBe(false);
    const citationsEvent = events.find((e) => e.type === "citations");
    expect(citationsEvent?.type).toBe("citations");
    if (citationsEvent?.type === "citations") {
      expect(citationsEvent.fallbackNotice?.scope).toBe("embeddings");
    }
  });
});
