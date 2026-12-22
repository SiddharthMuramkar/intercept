import { Rating } from "ts-fsrs";
import { describe, expect, it } from "vitest";
import {
  type ConceptMemory,
  newConceptMemory,
  retrievability,
  reviewConcept,
} from "@/core/memory/fsrs-review";

const T0 = new Date("2026-03-01T09:00:00.000Z");
const hoursLater = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);

async function afterFirstGood(): Promise<ConceptMemory> {
  const { next } = await reviewConcept(newConceptMemory(T0), {
    rating: Rating.Good,
    now: T0,
    isNovelTransfer: false,
    fastOnly: false,
  });
  return next;
}

describe("FSRS-7 concept review (ts-fsrs, request_retention 0.90)", () => {
  it("schedules a first Good review with the FSRS-7 default weights", async () => {
    const state = await afterFirstGood();
    expect(state.reps).toBe(1);
    expect(state.stability).toBeCloseTo(3.9221, 3); // FSRS-7 default w[2] for Good
    expect(state.dueAt.getTime()).toBeGreaterThan(T0.getTime() + 4 * 86_400_000);
    expect(state.lastReviewAt).toEqual(T0);
    expect(state.accuracyEma).toBe(1);
  });

  it("tracks accuracy_ema with alpha 0.30", async () => {
    const good = await afterFirstGood();
    const { next } = await reviewConcept(good, {
      rating: Rating.Again,
      now: hoursLater(24 * 5),
      isNovelTransfer: false,
      fastOnly: false,
    });
    expect(next.accuracyEma).toBeCloseTo(0.7, 10);
    expect(next.reps).toBe(2);
  });

  it("counts novel-transfer correct answers", async () => {
    const good = await afterFirstGood();
    const { next } = await reviewConcept(good, {
      rating: Rating.Easy,
      now: hoursLater(24 * 6),
      isNovelTransfer: true,
      fastOnly: false,
    });
    expect(next.transferCount).toBe(1);
  });

  it("anti-cramming guard: a fast-only review changes stability_fast and nothing long-term", async () => {
    const good = await afterFirstGood();
    const retakeAt = hoursLater(1);

    const guarded = await reviewConcept(good, {
      rating: Rating.Hard,
      now: retakeAt,
      isNovelTransfer: false,
      fastOnly: true,
    });
    const unguarded = await reviewConcept(good, {
      rating: Rating.Hard,
      now: retakeAt,
      isNovelTransfer: false,
      fastOnly: false,
    });

    expect(guarded.next.stabilityFast).not.toBe(good.stabilityFast);
    expect(guarded.next.stability).toBe(good.stability);
    expect(guarded.next.difficulty).toBe(good.difficulty);
    expect(guarded.next.dueAt).toEqual(good.dueAt);
    expect(guarded.next.lastReviewAt).toEqual(good.lastReviewAt);
    expect(guarded.next.reps).toBe(good.reps);
    expect(guarded.next.accuracyEma).toBe(good.accuracyEma);
    expect(guarded.next.fsrsState).toBe(good.fsrsState);

    // Control: without the guard the very same one-hour-later retake inflates long-term stability.
    expect(unguarded.next.stability).toBeGreaterThan(good.stability);
    expect(unguarded.next.reps).toBe(good.reps + 1);
  });

  it("ignores fastOnly when there is no prior review to protect", async () => {
    const { next } = await reviewConcept(newConceptMemory(T0), {
      rating: Rating.Good,
      now: T0,
      isNovelTransfer: false,
      fastOnly: true,
    });
    expect(next.reps).toBe(1);
    expect(next.stability).toBeGreaterThan(0);
  });

  it("is deterministic", async () => {
    const run = async () =>
      (
        await reviewConcept(newConceptMemory(T0), {
          rating: Rating.Good,
          now: T0,
          isNovelTransfer: false,
          fastOnly: false,
        })
      ).next;
    expect(await run()).toEqual(await run());
  });

  it("computes live retrievability R(t): 0 when unseen, decaying afterwards", async () => {
    expect(await retrievability(newConceptMemory(T0), T0)).toBe(0);
    const good = await afterFirstGood();
    const early = await retrievability(good, hoursLater(12));
    const late = await retrievability(good, hoursLater(24 * 30));
    expect(early).toBeGreaterThan(0.9);
    expect(early).toBeLessThanOrEqual(1);
    expect(late).toBeLessThan(early);
    expect(late).toBeGreaterThan(0);
  });

  it("keeps reviewing a Concept after a lapse puts the card in Relearning and Learning states", async () => {
    let memory = await afterFirstGood();
    const lapse = await reviewConcept(memory, {
      rating: Rating.Again,
      now: hoursLater(24 * 10),
      isNovelTransfer: false,
      fastOnly: false,
    });
    memory = lapse.next;
    expect(memory.lapses).toBe(1);
    const recovered = await reviewConcept(memory, {
      rating: Rating.Good,
      now: hoursLater(24 * 10 + 1),
      isNovelTransfer: false,
      fastOnly: false,
    });
    expect(recovered.next.reps).toBe(3);

    // A brand-new Concept answered wrong lands in Learning and must be reviewable too.
    const learning = (
      await reviewConcept(newConceptMemory(T0), {
        rating: Rating.Again,
        now: T0,
        isNovelTransfer: false,
        fastOnly: false,
      })
    ).next;
    const again = await reviewConcept(learning, {
      rating: Rating.Good,
      now: hoursLater(1),
      isNovelTransfer: false,
      fastOnly: false,
    });
    expect(again.next.reps).toBe(2);
  });
});
