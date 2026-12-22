import { describe, expect, it } from "vitest";
import { rankUpNextCards, UP_NEXT_MAX_CARDS } from "@/core/memory/up-next-ranker";

describe("Deterministic 3-card Up Next review ranker", () => {
  const now = new Date("2026-12-22T12:00:00.000Z");

  it("caps output at 3 cards and nudges unpracticed Scenarios 4 & 6 first for a fresh Learner", () => {
    const cards = rankUpNextCards({
      now,
      misconceptions: [],
      concepts: [],
      practicedScenarios: [],
      registeredLessonByConcept: {},
      availableDrillDomains: ["D1", "D2", "D3", "D4", "D5"],
    });

    expect(cards).toHaveLength(UP_NEXT_MAX_CARDS);
    expect(cards[0]?.kind).toBe("unpracticed_scenario");
    expect(cards[0]?.href).toBe("/drills?scenario=S4&mode=quick_5");
    expect(cards[1]?.href).toBe("/drills?scenario=S6&mode=quick_5");
    // Determinism: identical input returns byte-identical order
    expect(
      rankUpNextCards({
        now,
        misconceptions: [],
        concepts: [],
        practicedScenarios: [],
        registeredLessonByConcept: {},
        availableDrillDomains: ["D1", "D2", "D3", "D4", "D5"],
      }),
    ).toEqual(cards);
  });

  it("prioritizes regressed Misconceptions > active assessment Misconceptions > decaying weighted Concepts > unpracticed S4 & S6", () => {
    const cards = rankUpNextCards({
      now,
      misconceptions: [
        // Must NEVER be promoted as assessment priority ahead of active assessment/decaying
        {
          code: "MIS-MCP-01",
          title: "Inferred chat misconception",
          conceptId: "d2.mcp.structured_error_contract",
          examDomain: "D2",
          status: "active",
          evidenceSource: "tutor_chat",
          observationCount: 5,
          lastObservedAt: now,
        },
        {
          code: "MIS-LOOP-02",
          title: "Splits tool_result blocks",
          conceptId: "d1.loop.tool_result_appending",
          examDomain: "D1",
          status: "active",
          evidenceSource: "assessment",
          observationCount: 1,
          lastObservedAt: now,
        },
        {
          code: "MIS-CTX-01",
          title: "Drops provenance metadata",
          conceptId: "d5.provenance.temporal_conflict_annotation",
          examDomain: "D5",
          status: "regressed",
          evidenceSource: "assessment",
          observationCount: 2,
          lastObservedAt: now,
        },
        {
          code: "MIS-LOOP-01",
          title: "Dismissed trap must stay out of Up Next",
          conceptId: "d1.loop.stop_reason_control",
          examDomain: "D1",
          status: "dismissed_by_learner",
          evidenceSource: "assessment",
          observationCount: 9,
          lastObservedAt: now,
        },
      ],
      concepts: [
        {
          conceptId: "d1.loop.stop_reason_control",
          title: "Branching agentic loops on stop_reason",
          examDomain: "D1",
          band: "fragile",
          retrievability: 0.45,
          dueAt: new Date("2026-12-21T00:00:00.000Z"),
        },
        {
          conceptId: "d5.context.prompt_caching",
          title: "Prompt caching prefix ordering",
          examDomain: "D5",
          band: "developing",
          retrievability: 0.72,
          dueAt: new Date("2026-12-21T00:00:00.000Z"),
        },
      ],
      practicedScenarios: ["S1"],
      registeredLessonByConcept: {
        "d1.loop.stop_reason_control": "lesson-1-1",
        "d5.provenance.temporal_conflict_annotation": "lesson-5-6",
      },
      availableDrillDomains: ["D1", "D2", "D3", "D4", "D5"],
    });

    expect(cards).toHaveLength(3);
    // 1. regressed Misconception -> parent Lesson Widget refresher
    expect(cards[0]?.kind).toBe("regressed_misconception");
    expect(cards[0]?.id).toContain("MIS-CTX-01");
    expect(cards[0]?.href).toBe("/learn/lesson-5-6#lesson-widget");

    // 2. active assessment Misconception -> targeted Domain Scenario Drill
    expect(cards[1]?.kind).toBe("active_misconception");
    expect(cards[1]?.id).toContain("MIS-LOOP-02");
    expect(cards[1]?.href).toBe("/drills?domain=D1&mode=quick_5");

    // 3. overdue/decaying Concept weighted by D1 (27%) > D5 (15%) -> parent Lesson Widget refresher
    expect(cards[2]?.kind).toBe("decaying_concept");
    expect(cards[2]?.id).toContain("d1.loop.stop_reason_control");
    expect(cards[2]?.href).toBe("/learn/lesson-1-1#lesson-widget");

    // Dismissed misconception never surfaces
    expect(cards.some((c) => c.id.includes("MIS-LOOP-01"))).toBe(false);
  });

  it("deduplicates hrefs and nudges S4 & S6 ahead of other unpracticed scenarios when fewer than 3 higher-priority items exist", () => {
    const cards = rankUpNextCards({
      now,
      misconceptions: [
        {
          code: "MIS-LOOP-02",
          title: "Splits tool_result blocks",
          conceptId: "d1.loop.tool_result_appending",
          examDomain: "D1",
          status: "regressed",
          evidenceSource: "assessment",
          observationCount: 2,
          lastObservedAt: now,
        },
      ],
      concepts: [],
      practicedScenarios: ["S4"],
      registeredLessonByConcept: {},
      availableDrillDomains: ["D1"],
    });

    expect(cards).toHaveLength(3);
    expect(cards[0]?.kind).toBe("regressed_misconception");
    expect(cards[1]?.href).toBe("/drills?scenario=S6&mode=quick_5");
    expect(cards[2]?.kind).toBe("unpracticed_scenario");
    expect(new Set(cards.map((c) => c.href)).size).toBe(3);
  });
});
