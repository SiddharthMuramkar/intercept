import { Rating } from "ts-fsrs";
import { describe, expect, it } from "vitest";
import { mapObjectiveRating, type RatingInput } from "@/core/memory/rating";

const fresh: RatingInput = {
  isCorrect: true,
  isFlagged: false,
  priorExposureHoursAgo: null,
  context: "lesson_test",
  priorConceptReps: 0,
};

describe("objective FSRS-7 rating mapping", () => {
  it("maps any incorrect answer to Again", () => {
    expect(mapObjectiveRating({ ...fresh, isCorrect: false }).rating).toBe(Rating.Again);
    expect(
      mapObjectiveRating({ ...fresh, isCorrect: false, priorExposureHoursAgo: 2 })
        .sameItemWithin24h,
    ).toBe(false);
  });

  it("maps a fresh unflagged correct Lesson Test answer to Good", () => {
    expect(mapObjectiveRating(fresh).rating).toBe(Rating.Good);
    // Home-Lesson Test is never "novel transfer", even with prior reps.
    expect(mapObjectiveRating({ ...fresh, priorConceptReps: 5 }).rating).toBe(Rating.Good);
  });

  it("maps a Flagged-for-Review correct answer to Hard", () => {
    expect(mapObjectiveRating({ ...fresh, isFlagged: true }).rating).toBe(Rating.Hard);
  });

  it("maps a repeat-item correct answer to Hard, and marks same-item retakes inside 24h", () => {
    const soon = mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 3 });
    expect(soon.rating).toBe(Rating.Hard);
    expect(soon.sameItemWithin24h).toBe(true);

    const justOutside = mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 24 });
    expect(justOutside.rating).toBe(Rating.Hard);
    expect(justOutside.sameItemWithin24h).toBe(false);

    const justInside = mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 23.99 });
    expect(justInside.sameItemWithin24h).toBe(true);
  });

  it("maps a repeat exposure spaced at least 7 days to Good, unless it was flagged", () => {
    expect(mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 7 * 24 }).rating).toBe(
      Rating.Good,
    );
    expect(mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 7 * 24 - 1 }).rating).toBe(
      Rating.Hard,
    );
    expect(
      mapObjectiveRating({ ...fresh, priorExposureHoursAgo: 8 * 24, isFlagged: true }).rating,
    ).toBe(Rating.Hard);
  });

  it("maps fresh unflagged correct novel-transfer answers with prior reps to Easy", () => {
    for (const context of ["mock_exam", "scenario_drill", "topic6_synthesis"] as const) {
      expect(mapObjectiveRating({ ...fresh, context, priorConceptReps: 1 }).rating).toBe(
        Rating.Easy,
      );
      // Without a prior rep there is nothing to transfer from: Good.
      expect(mapObjectiveRating({ ...fresh, context, priorConceptReps: 0 }).rating).toBe(
        Rating.Good,
      );
    }
    expect(
      mapObjectiveRating({ ...fresh, context: "mock_exam", priorConceptReps: 3, isFlagged: true })
        .rating,
    ).toBe(Rating.Hard);
  });

  it("requires a novel Exam Scenario for Easy novel-transfer credit in Scenario Drills", () => {
    const sameScenario = mapObjectiveRating({
      ...fresh,
      context: "scenario_drill",
      priorConceptReps: 2,
      isNovelScenario: false,
    });
    expect(sameScenario.rating).toBe(Rating.Good);
    expect(sameScenario.isNovelTransfer).toBe(false);

    const novelScenario = mapObjectiveRating({
      ...fresh,
      context: "scenario_drill",
      priorConceptReps: 2,
      isNovelScenario: true,
    });
    expect(novelScenario.rating).toBe(Rating.Easy);
    expect(novelScenario.isNovelTransfer).toBe(true);
  });
});
