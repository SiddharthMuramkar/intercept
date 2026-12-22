import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-6-6",
  topicId: "topic-6-exam-scenarios",
  sortOrder: 6,
  slug: "scenario-6-structured-data-extraction",
  title: "Exam Scenario 6: Structured Data Extraction",
  subtitle:
    "Over-indexed deep synthesis closing the zero-official-sample gap: tool_use JSON schemas vs semantic validation, nullable anti-fabrication, bounded error-feedback retries, Message Batches correlation, calibrated confidence, segmented accuracy, and provenance across D2, D4, and D5.",
  estimatedMinutes: 13,
  examDomain: null,
  taskStatementId: null,
  taskStatementIds: ["2.3", "4.2", "4.3", "4.4", "4.5", "5.5", "5.6"],
  examScenarioId: "S6",
  primaryConceptIds: [
    "d4.schema.syntax_vs_semantic_guarantee",
    "d4.schema.nullable_anti_fabrication",
    "d4.schema.extensible_ambiguity_enums",
    "d4.validation.retry_with_error_feedback",
    "d4.validation.retry_limits_absent_data",
    "d4.batch.custom_id_correlation_selective_retry",
    "d5.calibration.segmented_accuracy_validation",
    "d5.provenance.claim_source_mapping_preservation",
  ],
  widgetEngineId: "schema-retry-pipeline",
  testItemIds: ["item-test-6-6-01", "item-test-6-6-02", "item-test-6-6-03", "item-test-6-6-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
