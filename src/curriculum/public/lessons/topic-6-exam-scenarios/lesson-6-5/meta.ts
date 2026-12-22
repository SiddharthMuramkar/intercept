import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-6-5",
  topicId: "topic-6-exam-scenarios",
  sortOrder: 5,
  slug: "scenario-5-claude-code-ci",
  title: "Exam Scenario 5: Claude Code for Continuous Integration",
  subtitle:
    "Synthesize D3 headless CI/CD flags, REVIEW.md, turn/budget caps, and deduped reviews with D4 explicit precision criteria, few-shot calibration, multi-pass independent review, and sync vs Message Batches trade-offs.",
  estimatedMinutes: 10,
  examDomain: null,
  taskStatementId: null,
  taskStatementIds: ["1.6", "3.6", "4.1", "4.2", "4.4", "4.5", "4.6"],
  examScenarioId: "S5",
  primaryConceptIds: [
    "d3.ci.headless_print_and_json_schema",
    "d3.ci.turn_and_budget_caps",
    "d3.ci.system_prompt_flags_and_review_md",
    "d4.prompting.explicit_report_skip_criteria",
    "d4.review.independent_fresh_reviewer",
    "d4.batch.sync_vs_batch_latency_fit",
  ],
  widgetEngineId: "ci-pipeline-simulator",
  testItemIds: ["item-test-6-5-01", "item-test-6-5-02", "item-test-6-5-03", "item-test-6-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
