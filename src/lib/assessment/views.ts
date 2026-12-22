import type { ArtifactExhibit } from "@/curriculum/schema";

/**
 * Wire types shared by the Test service, HTTP handlers and the client UI. They are
 * type-only and deliberately contain no answer keys, no winning rationale and no
 * per-option rationale before submission.
 */
export type DisplayLetter = "A" | "B" | "C" | "D";

export interface TestItemView {
  readonly itemId: string;
  readonly position: number;
  readonly scenarioBrief: string;
  readonly artifactExhibit: ArtifactExhibit | null;
  readonly stem: string;
  /** Options keyed by the shuffled DISPLAY letter. */
  readonly options: Readonly<Record<DisplayLetter, string>>;
}

export interface InProgressAttemptView {
  readonly status: "in_progress";
  readonly attemptId: string;
  readonly lessonId: string;
  readonly startedAt: string;
  readonly items: readonly TestItemView[];
  readonly flaggedItemIds: readonly string[];
}

export interface MemoryReviewSummary {
  readonly itemId: string;
  readonly role: "primary" | "secondary";
  /** 1 Again · 2 Hard · 3 Good · 4 Easy */
  readonly rating: number;
  readonly fastOnly: boolean;
}

export interface ConceptMemoryUpdate {
  readonly conceptId: string;
  readonly bandBefore: string;
  readonly bandAfter: string;
  readonly reviews: readonly MemoryReviewSummary[];
}

export interface MisconceptionUpdate {
  readonly code: string;
  readonly title: string;
  readonly event: string;
  readonly statusAfter: string;
}

export interface MemorySummary {
  readonly concepts: readonly ConceptMemoryUpdate[];
  readonly misconceptions: readonly MisconceptionUpdate[];
}

export interface DebriefItemView extends TestItemView {
  readonly chosen: DisplayLetter;
  readonly correct: DisplayLetter;
  readonly isCorrect: boolean;
  readonly flagged: boolean;
  /** Rationale for each DISPLAY letter A–D (the correct option's included). */
  readonly optionRationales: Readonly<Record<DisplayLetter, string>>;
  readonly correctRationale: string;
  readonly misconception: {
    readonly code: string;
    readonly title: string;
    readonly remediationHint: string;
  } | null;
}

export interface SubmittedAttemptView {
  readonly status: "submitted";
  readonly attemptId: string;
  readonly lessonId: string;
  readonly startedAt: string;
  readonly submittedAt: string;
  readonly correctCount: number;
  readonly itemCount: number;
  readonly items: readonly DebriefItemView[];
  readonly memory: MemorySummary;
  /** Deep link back to the parent Lesson's Widget. */
  readonly lessonHref: string;
}

export type TestAttemptView = InProgressAttemptView | SubmittedAttemptView;

export interface SubmittedAnswerInput {
  readonly itemId: string;
  /** The DISPLAY letter the Learner selected. */
  readonly selected: DisplayLetter;
  readonly flagged: boolean;
}
