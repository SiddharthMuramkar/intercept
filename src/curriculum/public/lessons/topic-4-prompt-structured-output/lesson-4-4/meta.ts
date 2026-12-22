import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-4",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 4,
  slug: "validation-retry-feedback-loops",
  title: "Implement validation, retry, and feedback loops for extraction quality",
  subtitle:
    "Construct error-feedback retries, stop looping on genuinely absent data, reconcile calculated vs stated totals, and log detected_pattern analytics.",
  estimatedMinutes: 8,
  examDomain: "D4",
  taskStatementId: "4.4",
  taskStatementIds: ["4.4"],
  examScenarioId: "S6",
  primaryConceptIds: [
    "d4.validation.retry_with_error_feedback",
    "d4.validation.retry_limits_absent_data",
    "d4.validation.self_correction_conflict_fields",
    "d4.validation.dismissal_pattern_analytics",
  ],
  widgetEngineId: "schema-retry-pipeline",
  testItemIds: ["item-test-4-4-01", "item-test-4-4-02", "item-test-4-4-03", "item-test-4-4-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
