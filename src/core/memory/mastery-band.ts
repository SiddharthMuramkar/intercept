export const MASTERY_BANDS = ["unseen", "fragile", "developing", "solid", "exam_ready"] as const;
export type MasteryBand = (typeof MASTERY_BANDS)[number];

export interface MasterySignals {
  readonly reps: number;
  /** Exponential moving accuracy (alpha 0.30). */
  readonly accuracyEma: number;
  /** Live FSRS-7 R(t) at classification time. */
  readonly retrievability: number;
  /** Long-term FSRS-7 stability in days. */
  readonly stability: number;
  /** Fresh correct answers under novel Exam Scenario transfer. */
  readonly transferCount: number;
  /** An `active` or `regressed` assessment Misconception targets this Concept. */
  readonly misconceptionBlocked: boolean;
}

/**
 * Continuous Mastery Band from Learner Memory signals. Pure and recomputed at read time so
 * decay is reflected without a write. Tiers are checked from the top; an unresolved
 * assessment Misconception caps a Concept at `developing`.
 */
export function classifyMasteryBand(signals: MasterySignals): MasteryBand {
  if (signals.reps === 0) {
    return "unseen";
  }

  const { accuracyEma, retrievability, stability, reps, transferCount } = signals;

  if (
    !signals.misconceptionBlocked &&
    reps >= 3 &&
    accuracyEma >= 0.85 &&
    retrievability >= 0.85 &&
    stability >= 21 &&
    transferCount >= 1
  ) {
    return "exam_ready";
  }

  if (
    !signals.misconceptionBlocked &&
    reps >= 2 &&
    accuracyEma >= 0.7 &&
    retrievability >= 0.75 &&
    stability >= 7
  ) {
    return "solid";
  }

  if (accuracyEma >= 0.5 && retrievability >= 0.7) {
    return "developing";
  }

  return "fragile";
}
