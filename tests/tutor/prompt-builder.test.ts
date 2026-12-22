import { describe, expect, it } from "vitest";
import {
  buildFrozenLearnerMemorySnapshot,
  buildTutorMessages,
  STATIC_TUTOR_SYSTEM_PROMPT,
} from "@/core/tutor/prompt-builder";
import { buildWidgetToolSchemas } from "@/core/tutor/widget-sync";
import type { WidgetStateSnapshot } from "@/widgets/contract";

const SNAPSHOT_TURN_1: WidgetStateSnapshot = {
  widgetId: "widget-lesson-1-1-agent-loop",
  engineKind: "agent-loop-stepper",
  mode: "lesson",
  stepIndex: 0,
  totalSteps: 5,
  activePreset: "reset",
  simplerViewActive: false,
  summary: "Baseline Turn 1 before tool_use.",
  metrics: { terminationMode: "stop_reason" },
  brokenInvariants: [],
  diffFromInitial: [],
  recentActions: [],
  tutorPolicy: "full-coaching",
};

const SNAPSHOT_TURN_2: WidgetStateSnapshot = {
  ...SNAPSHOT_TURN_1,
  stepIndex: 2,
  activePreset: "broken",
  simplerViewActive: true,
  summary: "Simplified view after Tap 2 escalation on broken loop.",
  metrics: { terminationMode: "text_presence" },
  brokenInvariants: [{ code: "STOP_REASON_GATE", message: "Stops on prose text." }],
};

describe("Tutor prompt builder (byte-stable prefix & user-turn tail)", () => {
  it("freezes Learner Memory snapshot with sorted keys and coarse due_now | due_soon | fresh buckets", () => {
    const now = new Date("2026-12-22T12:00:00.000Z");
    const snapA = buildFrozenLearnerMemorySnapshot({
      now,
      concepts: [
        {
          conceptId: "d1.loop.tool_result_appending",
          band: "developing",
          dueAt: new Date("2026-12-23T12:00:00.000Z"),
        },
        {
          conceptId: "d1.loop.stop_reason_control",
          band: "fragile",
          dueAt: new Date("2026-12-22T11:00:00.000Z"),
        },
        {
          conceptId: "d5.context.prompt_caching",
          band: "solid",
          dueAt: new Date("2026-12-30T12:00:00.000Z"),
        },
      ],
      misconceptions: [
        {
          code: "MIS-LOOP-02",
          title: "Splits tool_result blocks",
          status: "active",
          evidenceSource: "assessment",
        },
        {
          code: "MIS-LOOP-01",
          title: "Checks assistant text",
          status: "regressed",
          evidenceSource: "assessment",
        },
      ],
    });
    // Same input in reverse order MUST produce byte-identical JSON string!
    const snapB = buildFrozenLearnerMemorySnapshot({
      now,
      concepts: [
        {
          conceptId: "d5.context.prompt_caching",
          band: "solid",
          dueAt: new Date("2026-12-30T12:00:00.000Z"),
        },
        {
          conceptId: "d1.loop.stop_reason_control",
          band: "fragile",
          dueAt: new Date("2026-12-22T11:00:00.000Z"),
        },
        {
          conceptId: "d1.loop.tool_result_appending",
          band: "developing",
          dueAt: new Date("2026-12-23T12:00:00.000Z"),
        },
      ],
      misconceptions: [
        {
          code: "MIS-LOOP-01",
          title: "Checks assistant text",
          status: "regressed",
          evidenceSource: "assessment",
        },
        {
          code: "MIS-LOOP-02",
          title: "Splits tool_result blocks",
          status: "active",
          evidenceSource: "assessment",
        },
      ],
    });

    expect(snapA).toBe(snapB);
    const parsed = JSON.parse(snapA) as {
      concepts: Array<{ id: string; band: string; bucket: string }>;
      misconceptions: Array<{ code: string }>;
    };
    expect(parsed.concepts.map((c) => [c.id, c.bucket])).toEqual([
      ["d1.loop.stop_reason_control", "due_now"],
      ["d1.loop.tool_result_appending", "due_soon"],
      ["d5.context.prompt_caching", "fresh"],
    ]);
    expect(parsed.misconceptions.map((m) => m.code)).toEqual(["MIS-LOOP-01", "MIS-LOOP-02"]);
    // Never leaks exact ISO timestamps into the frozen prompt prefix.
    expect(snapA).not.toMatch(/2026-12-22T/);
  });

  it("keeps system prompt static and pedagogy-complete (canon vs live runtime, Socratic off-ramp, off-topic redirect)", () => {
    expect(STATIC_TUTOR_SYSTEM_PROMPT).toContain("Exam Canon (CCAR-F v1.2)");
    expect(STATIC_TUTOR_SYSTEM_PROMPT).toContain("Live Runtime");
    expect(STATIC_TUTOR_SYSTEM_PROMPT).toMatch(/Socratic/i);
    expect(STATIC_TUTOR_SYSTEM_PROMPT).toMatch(/just explain it/i);
    expect(STATIC_TUTOR_SYSTEM_PROMPT).toMatch(/off-topic/i);
    expect(STATIC_TUTOR_SYSTEM_PROMPT).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });

  it("keeps session prefix byte-identical across turns and injects live WidgetStateSnapshot strictly at the latest Learner turn tail", () => {
    const tools = buildWidgetToolSchemas("lesson");
    const frozenMemory = buildFrozenLearnerMemorySnapshot({
      now: new Date("2026-12-22T12:00:00.000Z"),
      concepts: [
        {
          conceptId: "d1.loop.stop_reason_control",
          band: "fragile",
          dueAt: new Date("2026-12-22T10:00:00.000Z"),
        },
      ],
      misconceptions: [],
    });
    const canon = "Lesson 1.1: Agentic loops branch on stop_reason.";

    const turn1 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: canon,
      frozenMemorySnapshot: frozenMemory,
      rolloverSummary: null,
      history: [],
      latestUserMessage: "Why did it stop early?",
      widgetSnapshot: SNAPSHOT_TURN_1,
    });

    const turn2 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: canon,
      frozenMemorySnapshot: frozenMemory,
      rolloverSummary: null,
      history: [
        { role: "user", content: "Why did it stop early?", widgetSnapshot: SNAPSHOT_TURN_1 },
        {
          role: "assistant",
          content: "Check stop_reason first.",
          reasoningContent: "Turn 1 exact reasoning",
          toolCalls: [],
        },
      ],
      latestUserMessage: "Still confused, explain simply.",
      widgetSnapshot: SNAPSHOT_TURN_2,
      escalatedFromSimplerView: true,
      modeHint: "explain",
    });

    // Prefix messages (system, context canon, frozen memory) MUST be byte-identical.
    expect(turn2.slice(0, 3)).toEqual(turn1.slice(0, 3));
    expect(tools).toEqual(buildWidgetToolSchemas("lesson"));

    // Prior reasoning_content is replayed verbatim.
    expect(turn2[4]).toEqual({
      role: "assistant",
      content: "Check stop_reason first.",
      reasoning_content: "Turn 1 exact reasoning",
    });

    // Turn 2's live Widget snapshot appears STRICTLY in the last user message tail.
    const serializedPrefixAndHistory = JSON.stringify(turn2.slice(0, -1));
    expect(serializedPrefixAndHistory).not.toContain(SNAPSHOT_TURN_2.summary);
    const tail = turn2[turn2.length - 1];
    expect(tail).toBeDefined();
    if (!tail) return;
    expect(tail.role).toBe("user");
    expect(tail.content).toContain("Still confused, explain simply.");
    expect(tail.content).toContain(SNAPSHOT_TURN_2.summary);
    expect(tail.content).toContain("escalatedFromSimplerView");
    expect(tail.content).toContain("just_explain");
  });

  it("includes rolloverSummary inside the new session prefix when rolling over", () => {
    const messages = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: "Lesson 1.1 canon.",
      frozenMemorySnapshot: '{"concepts":[],"misconceptions":[]}',
      rolloverSummary: "Previously reviewed tool_result bundling.",
      history: [],
      latestUserMessage: "Now what about max_tokens?",
    });
    expect(messages[2]?.content).toContain("Previously reviewed tool_result bundling.");
    expect(messages[0]?.content).toBe(STATIC_TUTOR_SYSTEM_PROMPT);
  });

  it("caps frozen snapshot at top 5 weak/due Concepts, top 5 regressed/active Misconceptions, readiness, and last 2 summaries", () => {
    const now = new Date("2026-12-22T12:00:00.000Z");
    const snap = buildFrozenLearnerMemorySnapshot({
      now,
      concepts: [
        {
          conceptId: "c.solid.fresh",
          band: "solid",
          dueAt: new Date("2026-12-30T12:00:00Z"),
          retrievability: 0.95,
        },
        {
          conceptId: "c.fragile.now.1",
          band: "fragile",
          dueAt: new Date("2026-12-20T12:00:00Z"),
          retrievability: 0.5,
        },
        {
          conceptId: "c.fragile.now.2",
          band: "fragile",
          dueAt: new Date("2026-12-20T12:00:00Z"),
          retrievability: 0.6,
        },
        {
          conceptId: "c.dev.now.1",
          band: "developing",
          dueAt: new Date("2026-12-21T12:00:00Z"),
          retrievability: 0.7,
        },
        {
          conceptId: "c.dev.now.2",
          band: "developing",
          dueAt: new Date("2026-12-21T12:00:00Z"),
          retrievability: 0.75,
        },
        {
          conceptId: "c.dev.soon",
          band: "developing",
          dueAt: new Date("2026-12-23T12:00:00Z"),
          retrievability: 0.85,
        },
        {
          conceptId: "c.ready.fresh",
          band: "exam_ready",
          dueAt: new Date("2027-01-10T12:00:00Z"),
          retrievability: 0.99,
        },
      ],
      misconceptions: [
        {
          code: "MIS-A",
          title: "A",
          status: "active",
          evidenceSource: "tutor_chat",
          observationCount: 1,
        },
        {
          code: "MIS-B",
          title: "B",
          status: "regressed",
          evidenceSource: "assessment",
          observationCount: 2,
        },
        {
          code: "MIS-C",
          title: "C",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 5,
        },
        {
          code: "MIS-D",
          title: "D",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 3,
        },
        {
          code: "MIS-E",
          title: "E",
          status: "regressed",
          evidenceSource: "tutor_chat",
          observationCount: 1,
        },
        {
          code: "MIS-F",
          title: "F",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 1,
        },
        {
          code: "MIS-G",
          title: "G",
          status: "remediated",
          evidenceSource: "assessment",
          observationCount: 9,
        },
      ],
      readiness: {
        score: 740,
        coverageLabel: "All 6 Exam Scenarios verified (120 unseen items)",
        isStale: true,
        staleReasons: ["older_than_14_days"],
        weakestDomain: "D2",
        weakestScenario: "S4",
      },
      recentSummaries: [
        {
          scopeType: "lesson",
          lessonId: "lesson-1-1",
          summaryText: "Latest 1",
          recommendedNext: null,
        },
        {
          scopeType: "lesson",
          lessonId: "lesson-1-2",
          summaryText: "Latest 2",
          recommendedNext: null,
        },
        {
          scopeType: "lesson",
          lessonId: "lesson-1-3",
          summaryText: "Oldest 3 dropped",
          recommendedNext: null,
        },
      ],
    });

    const parsed = JSON.parse(snap) as {
      concepts: Array<{ id: string }>;
      misconceptions: Array<{ code: string }>;
      readiness: {
        score: number;
        isStale: boolean;
        weakestDomain: string;
        weakestScenario: string;
      };
      recentSummaries: Array<{ summaryText: string }>;
    };
    expect(parsed.concepts.map((c) => c.id)).toEqual([
      "c.dev.now.1",
      "c.dev.now.2",
      "c.dev.soon",
      "c.fragile.now.1",
      "c.fragile.now.2",
    ]);
    expect(parsed.misconceptions.map((m) => m.code)).toEqual([
      "MIS-B",
      "MIS-C",
      "MIS-D",
      "MIS-E",
      "MIS-F",
    ]);
    expect(parsed.readiness).toMatchObject({
      score: 740,
      isStale: true,
      staleReasons: ["older_than_14_days"],
      weakestDomain: "D2",
      weakestScenario: "S4",
    });
    expect(parsed.recentSummaries).toHaveLength(2);
    expect(parsed.recentSummaries.map((s) => s.summaryText)).not.toContain("Oldest 3 dropped");
  });

  it("replays Turn N's persisted ragChunks byte-identically when building Turn N+1", () => {
    const turn1Chunks = [
      {
        sourceBadge: "Official Docs" as const,
        title: "Stop reasons",
        url: "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
        verifiedAt: "2026-12-01",
        excerpt: "Always branch on response.stop_reason.",
      },
    ];
    const frozen = '{"concepts":[],"misconceptions":[]}';
    const turn1 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: "Canon",
      frozenMemorySnapshot: frozen,
      rolloverSummary: null,
      history: [],
      latestUserMessage: "How does stop_reason work?",
      widgetSnapshot: SNAPSHOT_TURN_1,
      ragChunks: turn1Chunks,
    });
    const turn2 = buildTutorMessages({
      scopeType: "lesson",
      contextPrefix: "Canon",
      frozenMemorySnapshot: frozen,
      rolloverSummary: null,
      history: [
        {
          role: "user",
          content: "How does stop_reason work?",
          widgetSnapshot: SNAPSHOT_TURN_1,
          ragChunks: turn1Chunks,
        },
        {
          role: "assistant",
          content: "Branch on stop_reason.",
          reasoningContent: "Turn 1 reasoning",
        },
      ],
      latestUserMessage: "What about tool_use?",
      widgetSnapshot: SNAPSHOT_TURN_2,
      ragChunks: [],
    });

    expect(turn2[3]).toEqual(turn1[3]);
    expect(turn2[3]?.content).toContain("Always branch on response.stop_reason.");
  });
});
