import { describe, expect, it } from "vitest";
import { gradeAnswer } from "@/core/assessment/grading";

const MIS_CONCEPT: Record<string, string> = {
  "MIS-A": "d1.secondary.one",
  "MIS-B": "d1.other.concept",
};
const key = {
  correctOption: "A",
  primaryConceptId: "d1.primary.concept",
  secondaryConceptIds: ["d1.secondary.one", "d1.secondary.two"],
  distractorMisconceptions: { B: "MIS-A", C: "MIS-B" } as Record<string, string | undefined>,
} as const;
const conceptOfMisconception = (code: string) => MIS_CONCEPT[code];

describe("server-side single-select grading", () => {
  it("a correct answer only reviews the primary Concept and triggers no Misconception", () => {
    const graded = gradeAnswer({ key, chosen: "A", conceptOfMisconception });
    expect(graded).toEqual({
      isCorrect: true,
      chosenMisconceptionId: null,
      secondaryAgainConceptIds: [],
    });
  });

  it("a distractor mapped to a secondary Concept's Misconception applies Again to that secondary only", () => {
    const graded = gradeAnswer({ key, chosen: "B", conceptOfMisconception });
    expect(graded.isCorrect).toBe(false);
    expect(graded.chosenMisconceptionId).toBe("MIS-A");
    expect(graded.secondaryAgainConceptIds).toEqual(["d1.secondary.one"]);
  });

  it("a Misconception whose Concept is not a listed secondary never penalises a secondary", () => {
    const graded = gradeAnswer({ key, chosen: "C", conceptOfMisconception });
    expect(graded.chosenMisconceptionId).toBe("MIS-B");
    expect(graded.secondaryAgainConceptIds).toEqual([]);
  });

  it("a wrong distractor with no Misconception mapping is simply incorrect", () => {
    const graded = gradeAnswer({ key, chosen: "D", conceptOfMisconception });
    expect(graded).toEqual({
      isCorrect: false,
      chosenMisconceptionId: null,
      secondaryAgainConceptIds: [],
    });
  });
});
