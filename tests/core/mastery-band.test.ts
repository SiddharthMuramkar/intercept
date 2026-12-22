import { describe, expect, it } from "vitest";
import { classifyMasteryBand, type MasterySignals } from "@/core/memory/mastery-band";

const strong: MasterySignals = {
  reps: 4,
  accuracyEma: 0.9,
  retrievability: 0.92,
  stability: 30,
  transferCount: 2,
  misconceptionBlocked: false,
};

describe("Mastery Band classifier", () => {
  it("is unseen until the Concept has been reviewed", () => {
    expect(classifyMasteryBand({ ...strong, reps: 0 })).toBe("unseen");
  });

  it("is exam_ready only with deep, durable, transferred mastery", () => {
    expect(classifyMasteryBand(strong)).toBe("exam_ready");
    expect(classifyMasteryBand({ ...strong, transferCount: 0 })).toBe("solid");
    expect(classifyMasteryBand({ ...strong, stability: 10 })).toBe("solid");
    expect(classifyMasteryBand({ ...strong, retrievability: 0.8 })).toBe("solid");
  });

  it("is solid with repeated accurate recall and decent durability", () => {
    expect(
      classifyMasteryBand({
        reps: 2,
        accuracyEma: 0.75,
        retrievability: 0.8,
        stability: 8,
        transferCount: 0,
        misconceptionBlocked: false,
      }),
    ).toBe("solid");
  });

  it("is developing after a first correct review", () => {
    expect(
      classifyMasteryBand({
        reps: 1,
        accuracyEma: 1,
        retrievability: 0.95,
        stability: 3.9,
        transferCount: 0,
        misconceptionBlocked: false,
      }),
    ).toBe("developing");
  });

  it("is fragile after a miss or once recall has decayed", () => {
    expect(classifyMasteryBand({ ...strong, reps: 1, accuracyEma: 0, stability: 0.4 })).toBe(
      "fragile",
    );
    expect(classifyMasteryBand({ ...strong, reps: 3, accuracyEma: 0.9, retrievability: 0.3 })).toBe(
      "fragile",
    );
  });

  it("treats R(t) below 0.70 as fragile because the FSRS-7 curve has a heavy tail", () => {
    expect(classifyMasteryBand({ ...strong, reps: 2, retrievability: 0.66 })).toBe("fragile");
    expect(classifyMasteryBand({ ...strong, reps: 2, retrievability: 0.72, stability: 3 })).toBe(
      "developing",
    );
  });

  it("caps a Concept at developing while an active or regressed Misconception targets it", () => {
    expect(classifyMasteryBand({ ...strong, misconceptionBlocked: true })).toBe("developing");
    expect(classifyMasteryBand({ ...strong, misconceptionBlocked: true, accuracyEma: 0.2 })).toBe(
      "fragile",
    );
  });
});
