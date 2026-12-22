import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-3",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 3,
  slug: "structured-output-json-schemas",
  title: "Enforce structured output using tool use and JSON schemas",
  subtitle:
    "Distinguish JSON syntax guarantees from semantic correctness, prevent fabrication with nullable fields, and design extensible enums for ambiguity.",
  estimatedMinutes: 9,
  examDomain: "D4",
  taskStatementId: "4.3",
  taskStatementIds: ["4.3"],
  examScenarioId: "S6",
  primaryConceptIds: [
    "d4.schema.syntax_vs_semantic_guarantee",
    "d4.schema.tool_choice_extraction_forcing",
    "d4.schema.nullable_anti_fabrication",
    "d4.schema.extensible_ambiguity_enums",
  ],
  widgetEngineId: "schema-retry-pipeline",
  testItemIds: ["item-test-4-3-01", "item-test-4-3-02", "item-test-4-3-03", "item-test-4-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
