import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-6",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 6,
  slug: "multi-instance-multi-pass-review",
  title: "Design multi-instance and multi-pass review architectures",
  subtitle:
    "Defeat same-session anchoring with an independent fresh reviewer, split large PRs into per-file and cross-file passes, and add calibrated verification routing.",
  estimatedMinutes: 8,
  examDomain: "D4",
  taskStatementId: "4.6",
  taskStatementIds: ["4.6"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d4.review.independent_fresh_reviewer",
    "d4.review.per_file_and_cross_file_passes",
    "d4.review.verification_pass_calibrated_routing",
  ],
  widgetEngineId: "prompt-output-comparator",
  testItemIds: ["item-test-4-6-01", "item-test-4-6-02", "item-test-4-6-03", "item-test-4-6-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
