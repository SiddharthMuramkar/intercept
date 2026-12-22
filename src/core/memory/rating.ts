import { type Grade, Rating } from "ts-fsrs";

export type ReviewContext = "lesson_test" | "scenario_drill" | "mock_exam" | "topic6_synthesis";

export const ANTI_CRAMMING_WINDOW_HOURS = 24;
export const SPACED_REPEAT_HOURS = 7 * 24;

export interface RatingInput {
  readonly isCorrect: boolean;
  readonly isFlagged: boolean;
  /** Hours since this learner last answered this exact item; `null` when never answered. */
  readonly priorExposureHoursAgo: number | null;
  readonly context: ReviewContext;
  /** Reviews already recorded for the primary Concept before this one. */
  readonly priorConceptReps: number;
  /**
   * Whether this item's Exam Scenario has not yet been seen for the primary Concept.
   * Defaults to `true` when omitted so callers that only distinguish context stay compatible.
   */
  readonly isNovelScenario?: boolean;
}

export interface RatingDecision {
  readonly rating: Grade;
  /** Same-item retake inside the 24-hour anti-cramming window (a correct answer only). */
  readonly sameItemWithin24h: boolean;
  /** Fresh, unflagged correct answer under novel Exam Scenario transfer. */
  readonly isNovelTransfer: boolean;
}

/**
 * Objective FSRS-7 rating (spec #17 §6): Again on incorrect; Hard on repeat-item or
 * Flagged-for-Review correct; Good on fresh unflagged correct in a Test/Drill or a repeat
 * spaced ≥ 7 days; Easy on fresh unflagged correct under novel transfer with prior reps.
 */
export function mapObjectiveRating(input: RatingInput): RatingDecision {
  if (!input.isCorrect) {
    return { rating: Rating.Again, sameItemWithin24h: false, isNovelTransfer: false };
  }

  const hours = input.priorExposureHoursAgo;
  if (hours !== null) {
    if (hours >= SPACED_REPEAT_HOURS) {
      return {
        rating: input.isFlagged ? Rating.Hard : Rating.Good,
        sameItemWithin24h: false,
        isNovelTransfer: false,
      };
    }
    return {
      rating: Rating.Hard,
      sameItemWithin24h: hours < ANTI_CRAMMING_WINDOW_HOURS,
      isNovelTransfer: false,
    };
  }

  if (input.isFlagged) {
    return { rating: Rating.Hard, sameItemWithin24h: false, isNovelTransfer: false };
  }

  const novelContext = input.context !== "lesson_test" && (input.isNovelScenario ?? true);
  if (novelContext && input.priorConceptReps >= 1) {
    return { rating: Rating.Easy, sameItemWithin24h: false, isNovelTransfer: true };
  }
  return { rating: Rating.Good, sameItemWithin24h: false, isNovelTransfer: false };
}
