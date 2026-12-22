import { describe, expect, it } from "vitest";
import {
  applyMisconceptionObservation,
  type MisconceptionObservation,
  type MisconceptionRecord,
} from "@/core/memory/misconception-machine";

const T0 = new Date("2026-04-01T10:00:00.000Z");
const at = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);
const normal = { allowSingleItemFallback: false };
const fallback = { allowSingleItemFallback: true };

const trap = (itemId: string, hours = 0): MisconceptionObservation => ({
  kind: "chose_trap",
  itemId,
  at: at(hours),
});
const correct = (itemId: string, hours = 0, unassisted = true): MisconceptionObservation => ({
  kind: "answered_correctly",
  itemId,
  at: at(hours),
  unassisted,
});
const otherWrong = (itemId: string, hours = 0): MisconceptionObservation => ({
  kind: "answered_other_wrong",
  itemId,
  at: at(hours),
});

function run(
  steps: MisconceptionObservation[],
  policy = normal,
  start: MisconceptionRecord | null = null,
) {
  let record = start;
  const events: string[] = [];
  for (const step of steps) {
    const result = applyMisconceptionObservation(record, step, policy);
    record = result.record;
    events.push(...result.events.map((e) => `${e.from ?? "none"}->${e.to}:${e.type}`));
  }
  return { record, events };
}

describe("assessment Misconception state machine", () => {
  it("creates an active assessment-verified Misconception when a trap distractor is chosen", () => {
    const { record, events } = run([trap("item-a")]);
    expect(record).toMatchObject({
      status: "active",
      evidenceSource: "assessment",
      observationCount: 1,
    });
    expect(events).toEqual(["none->active:observed"]);
  });

  it("does nothing for a correct answer when no Misconception was ever observed", () => {
    const { record, events } = run([correct("item-a")]);
    expect(record).toBeNull();
    expect(events).toEqual([]);
  });

  it("remediates only after 2 consecutive unassisted correct answers on distinct items", () => {
    const first = run([trap("item-a"), correct("item-b", 1)]);
    expect(first.record?.status).toBe("active");

    const done = run([trap("item-a"), correct("item-b", 1), correct("item-c", 2)]);
    expect(done.record?.status).toBe("remediated");
    expect(done.record?.remediatedAt).toBe(at(2).toISOString());
    expect(done.events.at(-1)).toBe("active->remediated:remediated");
  });

  it("does not count the same item twice, nor assisted answers", () => {
    const sameItem = run([trap("item-a"), correct("item-b", 1), correct("item-b", 2)]);
    expect(sameItem.record?.status).toBe("active");

    const assisted = run([trap("item-a"), correct("item-b", 1), correct("item-c", 2, false)]);
    expect(assisted.record?.status).toBe("active");
  });

  it("breaks the streak on a miss of the same trap or any other wrong answer", () => {
    const missed = run([
      trap("item-a"),
      correct("item-b", 1),
      trap("item-c", 2),
      correct("item-d", 3),
    ]);
    expect(missed.record?.status).toBe("active");
    expect(missed.record?.streak).toHaveLength(1);

    const wrongOther = run([
      trap("item-a"),
      correct("item-b", 1),
      otherWrong("item-c", 2),
      correct("item-d", 3),
    ]);
    expect(wrongOther.record?.status).toBe("active");
  });

  it("with allowSingleItemFallback, the same item counts again only ≥24h later", () => {
    const tooSoon = run([trap("item-a"), correct("item-a", 1), correct("item-a", 10)], fallback);
    expect(tooSoon.record?.status).toBe("active");

    const spaced = run([trap("item-a"), correct("item-a", 1), correct("item-a", 25)], fallback);
    expect(spaced.record?.status).toBe("remediated");

    // ≥24h counts from the previously counted correct answer (exactly 24h is enough).
    const exactly = run([trap("item-a"), correct("item-a", 1), correct("item-a", 25)], fallback);
    expect(exactly.record?.status).toBe("remediated");

    const strict = run([trap("item-a"), correct("item-a", 1), correct("item-a", 100)], normal);
    expect(strict.record?.status).toBe("active");
  });

  it("regresses a remediated Misconception on the next miss and keeps the audit events", () => {
    const { record, events } = run([
      trap("item-a"),
      correct("item-b", 1),
      correct("item-c", 2),
      trap("item-a", 50),
    ]);
    expect(record?.status).toBe("regressed");
    expect(record?.observationCount).toBe(2);
    expect(events).toEqual([
      "none->active:observed",
      "active->active:streak_progress",
      "active->remediated:remediated",
      "remediated->regressed:regressed",
    ]);
  });

  it("clears regressed back to remediated through the same 2-distinct-correct rule", () => {
    const { record } = run([
      trap("item-a"),
      correct("item-b", 1),
      correct("item-c", 2),
      trap("item-a", 50),
      correct("item-b", 60),
      correct("item-d", 61),
    ]);
    expect(record?.status).toBe("remediated");
  });

  it("never auto-remediates a dismissed inferred flag, and reactivates it on assessment evidence", () => {
    const dismissed: MisconceptionRecord = {
      status: "dismissed_by_learner",
      evidenceSource: "tutor_chat",
      observationCount: 1,
      streak: [],
      remediatedAt: null,
    };
    expect(run([correct("item-a"), correct("item-b", 1)], normal, dismissed).record?.status).toBe(
      "dismissed_by_learner",
    );
    const reactivated = run([trap("item-a")], normal, dismissed);
    expect(reactivated.record).toMatchObject({ status: "active", evidenceSource: "assessment" });
    expect(reactivated.events).toEqual(["dismissed_by_learner->active:reactivated"]);
  });
});
