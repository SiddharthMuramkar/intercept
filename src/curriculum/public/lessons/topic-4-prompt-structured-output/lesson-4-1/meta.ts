import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-4-1",
  topicId: "topic-4-prompt-structured-output",
  sortOrder: 1,
  slug: "explicit-criteria-precision",
  title: "Design prompts with explicit criteria to improve precision and reduce false positives",
  subtitle:
    "Replace vague conservatism instructions with categorical report-vs-skip rules, code-anchored severity tiers, and noisy-category triage.",
  estimatedMinutes: 8,
  examDomain: "D4",
  taskStatementId: "4.1",
  taskStatementIds: ["4.1"],
  examScenarioId: "S5",
  primaryConceptIds: [
    "d4.prompting.explicit_report_skip_criteria",
    "d4.prompting.noisy_category_triage",
    "d4.prompting.code_anchored_severity_tiers",
  ],
  widgetEngineId: "prompt-output-comparator",
  testItemIds: ["item-test-4-1-01", "item-test-4-1-02", "item-test-4-1-03", "item-test-4-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
