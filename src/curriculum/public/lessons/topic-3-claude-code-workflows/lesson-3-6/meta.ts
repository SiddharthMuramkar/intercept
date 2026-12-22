import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-6",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 6,
  slug: "claude-code-ci-cd-pipelines",
  title: "Integrate Claude Code into CI/CD pipelines (--max-turns, --max-budget-usd, REVIEW.md)",
  subtitle:
    "Run Claude Code headlessly with -p, --bare, --output-format json, --json-schema, --max-turns, --max-budget-usd, --system-prompt vs --append-system-prompt, REVIEW.md, and deduplicated independent PR reviews.",
  estimatedMinutes: 10,
  examDomain: "D3",
  taskStatementId: "3.6",
  taskStatementIds: ["3.6"],
  examScenarioId: "S5",
  primaryConceptIds: [
    "d3.ci.headless_print_and_json_schema",
    "d3.ci.turn_and_budget_caps",
    "d3.ci.system_prompt_flags_and_review_md",
    "d3.ci.independent_review_and_deduplication",
  ],
  widgetEngineId: "ci-pipeline-simulator",
  testItemIds: ["item-test-3-6-01", "item-test-3-6-02", "item-test-3-6-03", "item-test-3-6-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
