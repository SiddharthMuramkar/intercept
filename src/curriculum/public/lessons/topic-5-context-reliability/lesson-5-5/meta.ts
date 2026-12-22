import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-5",
  topicId: "topic-5-context-reliability",
  sortOrder: 5,
  slug: "human-review-confidence-calibration",
  title: "Design human review workflows and confidence calibration",
  subtitle:
    "Expose rare-segment extraction failures hidden behind aggregate accuracy, calibrate field-level confidence thresholds on labeled validation sets, and monitor drift via stratified random sampling.",
  estimatedMinutes: 8,
  examDomain: "D5",
  taskStatementId: "5.5",
  taskStatementIds: ["5.5"],
  examScenarioId: "S6",
  primaryConceptIds: [
    "d5.calibration.segmented_accuracy_validation",
    "d5.calibration.labeled_threshold_routing",
    "d5.calibration.stratified_random_audit_sampling",
  ],
  widgetEngineId: "reliability-escalation-router",
  testItemIds: ["item-test-5-5-01", "item-test-5-5-02", "item-test-5-5-03", "item-test-5-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
