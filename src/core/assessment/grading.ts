import type { OptionLetter } from "./option-order";

/** The minimal slice of a server-only answer key that grading needs. */
export interface GradingKey {
  readonly correctOption: OptionLetter;
  readonly primaryConceptId: string;
  readonly secondaryConceptIds: readonly string[];
  readonly distractorMisconceptions: Readonly<Partial<Record<OptionLetter, string>>>;
}

export interface GradedAnswer {
  readonly isCorrect: boolean;
  /** `MIS-*` code the chosen distractor is mapped to, if any. */
  readonly chosenMisconceptionId: string | null;
  /** Secondary Concepts that receive `Again` because the chosen Misconception targets them. */
  readonly secondaryAgainConceptIds: readonly string[];
}

/**
 * Pure, authored-letter grading. The primary Concept is always reviewed by the caller;
 * a secondary Concept is penalised only when the chosen distractor triggers a
 * Misconception that is mapped to that exact secondary Concept.
 */
export function gradeAnswer(input: {
  key: GradingKey;
  chosen: OptionLetter;
  conceptOfMisconception: (misconceptionId: string) => string | undefined;
}): GradedAnswer {
  const { key, chosen, conceptOfMisconception } = input;
  if (chosen === key.correctOption) {
    return { isCorrect: true, chosenMisconceptionId: null, secondaryAgainConceptIds: [] };
  }
  const chosenMisconceptionId = key.distractorMisconceptions[chosen] ?? null;
  if (chosenMisconceptionId === null) {
    return { isCorrect: false, chosenMisconceptionId: null, secondaryAgainConceptIds: [] };
  }
  const targetConceptId = conceptOfMisconception(chosenMisconceptionId);
  const secondaryAgainConceptIds = key.secondaryConceptIds.filter(
    (conceptId) => conceptId === targetConceptId && conceptId !== key.primaryConceptId,
  );
  return { isCorrect: false, chosenMisconceptionId, secondaryAgainConceptIds };
}
