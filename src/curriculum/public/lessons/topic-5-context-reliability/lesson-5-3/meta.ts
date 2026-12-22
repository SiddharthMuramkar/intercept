import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-5-3",
  topicId: "topic-5-context-reliability",
  sortOrder: 3,
  slug: "multi-agent-error-propagation",
  title: "Implement error propagation strategies across multi-agent systems",
  subtitle:
    "Propagate structured error context with partial results, distinguish access failures from valid empty responses, retry transient faults locally, and annotate synthesis coverage gaps.",
  estimatedMinutes: 8,
  examDomain: "D5",
  taskStatementId: "5.3",
  taskStatementIds: ["5.3"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d5.errors.structured_subagent_propagation",
    "d5.errors.graceful_degradation_vs_suppression",
    "d5.errors.synthesis_coverage_annotations",
  ],
  widgetEngineId: "reliability-escalation-router",
  testItemIds: ["item-test-5-3-01", "item-test-5-3-02", "item-test-5-3-03", "item-test-5-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
