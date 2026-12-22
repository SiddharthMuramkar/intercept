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
});
