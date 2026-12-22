import { describe, expect, it } from "vitest";
import {
  computePaceTimerState,
  DRILL_MODES,
  type DrillCandidateItem,
  PACE_TIMER_30_MIN_SECONDS,
  rankWeakDomains,
  selectDrillItems,
} from "@/core/drills/selection";

function makeItem(
  itemId: string,
  pool: DrillCandidateItem["pool"],
  overrides: Partial<DrillCandidateItem> = {},
): DrillCandidateItem {
  return {
    itemId,
    pool,
    status: "verified",
    scenarioId: "S4",
    examDomain: "D1",
    primaryConceptId: "d1.loop.stop_reason_control",
    ...overrides,
  };
}

describe("Scenario Drill selection (strict pool isolation & filtering)", () => {
  it("never samples test or mock pool items even when matching scenario/domain filters", () => {
    const candidates: DrillCandidateItem[] = [
      makeItem("item-test-1-1-01", "test", { scenarioId: "S4", examDomain: "D1" }),
      makeItem("item-mock-s4-01", "mock", { scenarioId: "S4", examDomain: "D1" }),
      makeItem("item-drill-s4-retired", "drill", {
        scenarioId: "S4",
        examDomain: "D1",
        status: "retired",
      }),
      makeItem("item-drill-s4-draft", "drill", {
        scenarioId: "S4",
        examDomain: "D1",
        status: "draft",
      }),
      makeItem("item-drill-s4-01", "drill", { scenarioId: "S4", examDomain: "D1" }),
      makeItem("item-drill-s4-02", "drill", { scenarioId: "S4", examDomain: "D2" }),
    ];

    const result = selectDrillItems({
      candidates,
      mode: "quick_5",
      filterScenario: "S4",
      seed: "seed-1",
    });

    expect(result.availableCount).toBe(2);
    expect(result.targetCount).toBe(5);
    expect(result.selected.map((i) => i.itemId).sort()).toEqual([
      "item-drill-s4-01",
      "item-drill-s4-02",
    ]);
    expect(result.selected.every((i) => i.pool === "drill")).toBe(true);
  });

  it("filters strictly by Exam Scenario or Exam Domain and caps at 5 (quick) or 15 (full)", () => {
    const s4Items = Array.from({ length: 6 }, (_, i) =>
      makeItem(`item-drill-s4-${i + 1}`, "drill", { scenarioId: "S4", examDomain: "D3" }),
    );
    const s6Items = Array.from({ length: 12 }, (_, i) =>
      makeItem(`item-drill-s6-${i + 1}`, "drill", { scenarioId: "S6", examDomain: "D4" }),
    );
    const candidates = [...s4Items, ...s6Items];

    const quickS4 = selectDrillItems({
      candidates,
      mode: "quick_5",
      filterScenario: "S4",
      seed: "s4-quick",
    });
    expect(quickS4.selected).toHaveLength(5);
    expect(quickS4.selected.every((i) => i.scenarioId === "S4")).toBe(true);

    const domainD4 = selectDrillItems({
      candidates,
      mode: "full_15",
      filterDomain: "D4",
      seed: "d4-full",
    });
    expect(domainD4.availableCount).toBe(12);
    expect(domainD4.selected).toHaveLength(12);
    expect(domainD4.selected.every((i) => i.examDomain === "D4")).toBe(true);

    const fullAll = selectDrillItems({
      candidates,
      mode: "full_15",
      seed: "all-full",
    });
    expect(fullAll.availableCount).toBe(18);
    expect(fullAll.selected).toHaveLength(15);
    expect(new Set(fullAll.selected.map((i) => i.itemId)).size).toBe(15);
  });

  it("prioritizes unseen drill items before previously answered items and weak concepts first", () => {
    const candidates: DrillCandidateItem[] = [
      makeItem("item-drill-seen", "drill", { primaryConceptId: "c-weak" }),
      makeItem("item-drill-unseen-strong", "drill", { primaryConceptId: "c-strong" }),
      makeItem("item-drill-unseen-weak", "drill", { primaryConceptId: "c-weak" }),
    ];

    const result = selectDrillItems({
      candidates,
      mode: "quick_5",
      answeredItemIds: new Set(["item-drill-seen"]),
      conceptStrengthById: new Map([
        ["c-weak", 0.25],
        ["c-strong", 0.95],
      ]),
      seed: "priority-seed",
    });

    expect(result.selected.map((i) => i.itemId)).toEqual([
      "item-drill-unseen-weak",
      "item-drill-unseen-strong",
      "item-drill-seen",
    ]);
  });

  it("computes advisory non-blocking 30-minute pace timer state from server start timestamp", () => {
    expect(DRILL_MODES.full_15.defaultPaceTimerSeconds).toBe(PACE_TIMER_30_MIN_SECONDS);
    expect(PACE_TIMER_30_MIN_SECONDS).toBe(1800);

    const startedAt = new Date("2026-12-22T10:00:00.000Z");
    expect(computePaceTimerState({ startedAt, paceTimerSeconds: null, now: startedAt })).toEqual({
      enabled: false,
    });

    const midway = computePaceTimerState({
      startedAt,
      paceTimerSeconds: 1800,
      now: new Date("2026-12-22T10:12:30.000Z"),
    });
    expect(midway).toEqual({
      enabled: true,
      durationSeconds: 1800,
      elapsedSeconds: 750,
      remainingSeconds: 1050,
      expired: false,
    });

    const pastTarget = computePaceTimerState({
      startedAt,
      paceTimerSeconds: 1800,
      now: new Date("2026-12-22T10:35:00.000Z"),
    });
    expect(pastTarget).toEqual({
      enabled: true,
      durationSeconds: 1800,
      elapsedSeconds: 2100,
      remainingSeconds: 0,
      expired: true,
    });
  });

  it("ranks reviewed Exam Domains from weakest accuracy to strongest and flags unpracticed ones", () => {
    const ranked = rankWeakDomains({
      conceptStates: [
        { conceptId: "c-d1-a", examDomain: "D1", reps: 3, accuracyEma: 0.9 },
        { conceptId: "c-d4-a", examDomain: "D4", reps: 2, accuracyEma: 0.3 },
        { conceptId: "c-d4-b", examDomain: "D4", reps: 1, accuracyEma: 0.5 },
        { conceptId: "c-d2-a", examDomain: "D2", reps: 0, accuracyEma: 0 },
      ],
    });

    expect(ranked[0]).toMatchObject({
      examDomain: "D4",
      reviewedConcepts: 2,
      averageAccuracy: 0.4,
    });
    expect(ranked[1]).toMatchObject({
      examDomain: "D1",
      reviewedConcepts: 1,
      averageAccuracy: 0.9,
    });
    expect(ranked.find((d) => d.examDomain === "D2")).toMatchObject({
      reviewedConcepts: 0,
      averageAccuracy: null,
    });
    expect(ranked).toHaveLength(5);
  });
});
