import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-3",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 3,
  slug: "subagent-invocation-and-context",
  title: "Configure subagent invocation, context passing, and spawning",
  subtitle:
    "Wire Task/Agent spawning inside coordinator allowedTools, launch independent subagents in parallel in one turn, pass complete structured findings, and delegate by goal rather than brittle scripts.",
  estimatedMinutes: 9,
  examDomain: "D1",
  taskStatementId: "1.3",
  taskStatementIds: ["1.3"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d1.subagents.task_tool_spawning",
    "d1.subagents.explicit_context_passing",
    "d1.subagents.parallel_turn_fanout",
    "d1.subagents.goal_oriented_delegation",
  ],
  widgetEngineId: "orchestration-graph-lab",
  testItemIds: ["item-test-1-3-01", "item-test-1-3-02", "item-test-1-3-03", "item-test-1-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
