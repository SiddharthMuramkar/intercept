import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-4",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 4,
  slug: "plan-mode-vs-direct-execution",
  title: "Determine when to use plan mode vs direct execution",
  subtitle:
    "Match Plan Mode, Direct Execution, and all six permission modes to blast radius and ambiguity, and isolate verbose codebase discovery inside the read-only Explore subagent.",
  estimatedMinutes: 8,
  examDomain: "D3",
  taskStatementId: "3.4",
  taskStatementIds: ["3.4"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d3.workflows.plan_mode_complex_changes",
    "d3.workflows.direct_execution_scoped_tasks",
    "d3.workflows.explore_subagent_isolation",
  ],
  widgetEngineId: "claude-config-cascade",
  testItemIds: ["item-test-3-4-01", "item-test-3-4-02", "item-test-3-4-03", "item-test-3-4-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
