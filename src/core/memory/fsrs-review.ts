import { DefaultScheduler, type Grade } from "ts-fsrs";

export const FSRS_MODEL_VERSION = "FSRS-7" as const;
export const FSRS_REQUEST_RETENTION = 0.9;
export const ACCURACY_EMA_ALPHA = 0.3;

const MS_PER_DAY = 86_400_000;

/** Layer 1 per-Concept memory state (mirrors `learner_concept_state`). */
export interface ConceptMemory {
  /** ts-fsrs card state: 0 New, 1 Learning, 2 Review, 3 Relearning. */
  readonly fsrsState: number;
  readonly stability: number;
  readonly stabilityFast: number;
  readonly difficulty: number;
  readonly reps: number;
  readonly lapses: number;
  readonly scheduledDays: number;
  readonly learningStep: number;
  readonly dueAt: Date;
  readonly lastReviewAt: Date | null;
  readonly accuracyEma: number;
  readonly transferCount: number;
}

export interface ConceptReviewInput {
  readonly rating: Grade;
  readonly now: Date;
  readonly isNovelTransfer: boolean;
  /** Anti-cramming guard: update `stabilityFast` only, never the long-term schedule. */
  readonly fastOnly: boolean;
}

export interface ConceptReviewResult {
  readonly next: ConceptMemory;
  readonly elapsedDays: number;
  /** True when the guard actually applied (a prior review existed to protect). */
  readonly fastOnlyApplied: boolean;
}

type Scheduler = Awaited<ReturnType<typeof DefaultScheduler<"FSRS-7">>>;
type SchedulerCard = Parameters<Scheduler["review"]>[0]["card"];

let schedulerPromise: Promise<Scheduler> | null = null;

function getScheduler(): Promise<Scheduler> {
  schedulerPromise ??= DefaultScheduler({
    version: FSRS_MODEL_VERSION,
    desiredRetention: FSRS_REQUEST_RETENTION,
    enableFuzz: false,
  });
  return schedulerPromise;
}

/** ts-fsrs 6 schedule statuses; card state 3 (Relearning) is a `learning` schedule status. */
const SCHEDULE_STATUS = ["new", "learning", "review", "learning"] as const;

export function newConceptMemory(now: Date): ConceptMemory {
  return {
    fsrsState: 0,
    stability: 0,
    stabilityFast: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    scheduledDays: 0,
    learningStep: 0,
    dueAt: now,
    lastReviewAt: null,
    accuracyEma: 0,
    transferCount: 0,
  };
}

function toCard(conceptKey: string, memory: ConceptMemory): SchedulerCard {
  return {
    cardId: conceptKey,
    state: memory.fsrsState,
    scheduleStatus: SCHEDULE_STATUS[memory.fsrsState] ?? "review",
    stability: memory.stability,
    stabilityFast: memory.stabilityFast,
    difficulty: memory.difficulty,
    reps: memory.reps,
    lapses: memory.lapses,
    scheduledDays: memory.scheduledDays,
    learningStep: memory.learningStep,
    dueAt: memory.dueAt,
    lastReviewAt: memory.lastReviewAt,
  } as SchedulerCard;
}

/** Applies one deterministic FSRS-7 review to a Concept's memory state. */
export async function reviewConcept(
  current: ConceptMemory,
  input: ConceptReviewInput,
): Promise<ConceptReviewResult> {
  const scheduler = await getScheduler();
  const elapsedDays = current.lastReviewAt
    ? Math.max(0, (input.now.getTime() - current.lastReviewAt.getTime()) / MS_PER_DAY)
    : 0;

  const card =
    current.reps === 0
      ? scheduler.newCard({ now: input.now, cardId: "concept" })
      : toCard("concept", current);
  const reviewed = scheduler.review({ card, now: input.now, grade: input.rating }).card;

  if (input.fastOnly && current.reps >= 1) {
    return {
      next: { ...current, stabilityFast: reviewed.stabilityFast },
      elapsedDays,
      fastOnlyApplied: true,
    };
  }

  const isCorrect = input.rating > 1;
  const observation = isCorrect ? 1 : 0;
  const accuracyEma =
    current.reps === 0
      ? observation
      : ACCURACY_EMA_ALPHA * observation + (1 - ACCURACY_EMA_ALPHA) * current.accuracyEma;

  return {
    next: {
      fsrsState: reviewed.state,
      stability: reviewed.stability,
      stabilityFast: reviewed.stabilityFast,
      difficulty: reviewed.difficulty,
      reps: reviewed.reps,
      lapses: reviewed.lapses,
      scheduledDays: reviewed.scheduledDays,
      learningStep: reviewed.learningStep,
      dueAt: reviewed.dueAt,
      lastReviewAt: input.now,
      accuracyEma,
      transferCount: current.transferCount + (isCorrect && input.isNovelTransfer ? 1 : 0),
    },
    elapsedDays,
    fastOnlyApplied: false,
  };
}

/** Live FSRS-7 retrievability R(t) in [0, 1]; 0 for a Concept that was never reviewed. */
export async function retrievability(
  memory: Pick<
    ConceptMemory,
    "reps" | "stability" | "stabilityFast" | "difficulty" | "lastReviewAt"
  >,
  now: Date,
): Promise<number> {
  if (memory.reps === 0 || memory.stability <= 0 || memory.lastReviewAt === null) {
    return 0;
  }
  const scheduler = await getScheduler();
  const elapsedDays = Math.max(0, (now.getTime() - memory.lastReviewAt.getTime()) / MS_PER_DAY);
  const value = scheduler.model.forgettingCurve(
    {
      stability: memory.stability,
      stabilityFast: memory.stabilityFast,
      difficulty: memory.difficulty,
    },
    elapsedDays,
  );
  return Math.min(1, Math.max(0, value));
}
