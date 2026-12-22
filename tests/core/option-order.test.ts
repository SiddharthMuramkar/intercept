import { describe, expect, it } from "vitest";
import {
  authoredLetterAt,
  createOptionOrder,
  displayLetterOf,
  type OptionOrder,
} from "@/core/assessment/option-order";

const LETTERS = ["A", "B", "C", "D"] as const;

describe("option order (retake reshuffling)", () => {
  it("is a deterministic permutation of A–D for a given seed", () => {
    const first = createOptionOrder("seed-one");
    const again = createOptionOrder("seed-one");
    expect(again).toEqual(first);
    expect([...first].sort()).toEqual(["A", "B", "C", "D"]);
  });

  it("maps display letters back to authored letters and round-trips", () => {
    const order: OptionOrder = ["C", "A", "D", "B"];
    expect(authoredLetterAt(order, "A")).toBe("C");
    expect(authoredLetterAt(order, "D")).toBe("B");
    for (const display of LETTERS) {
      expect(displayLetterOf(order, authoredLetterAt(order, display))).toBe(display);
    }
  });

  it("never repeats the previous attempt's order on a retake, for every seed", () => {
    const previous: OptionOrder = ["A", "B", "C", "D"];
    for (let i = 0; i < 200; i++) {
      const next = createOptionOrder(`retake-${i}`, previous);
      expect(next.join("")).not.toBe(previous.join(""));
    }
  });

  it("produces more than one distinct order across seeds (it actually shuffles)", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      seen.add(createOptionOrder(`s-${i}`).join(""));
    }
    expect(seen.size).toBeGreaterThan(10);
  });
});
