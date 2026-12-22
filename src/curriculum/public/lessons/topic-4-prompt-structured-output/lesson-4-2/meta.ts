import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-2",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 2,
  slug: "few-shot-prompting",
  title: "Apply few-shot prompting to improve output consistency and quality",
  subtitle:
    "Use 2–4 targeted examples to model ambiguous-case judgment, lock structured output fields, and generalize across varied document layouts.",
  estimatedMinutes: 8,
  examDomain: "D4",
  taskStatementId: "4.2",
  taskStatementIds: ["4.2"],
  examScenarioId: "S6",
  primaryConceptIds: [
    "d4.fewshot.targeted_ambiguous_examples",
    "d4.fewshot.consistent_structured_formatting",
    "d4.fewshot.varied_document_layout_generalization",
  ],
  widgetEngineId: "prompt-output-comparator",
  testItemIds: ["item-test-4-2-01", "item-test-4-2-02", "item-test-4-2-03", "item-test-4-2-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
