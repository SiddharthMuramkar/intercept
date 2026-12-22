import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-2",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 2,
  slug: "coordinator-subagent-patterns",
  title: "Orchestrate multi-agent systems with coordinator-subagent patterns",
  subtitle:
    "Keep routing, error handling, observability, and synthesis inside a hub coordinator while dispatching isolated subagents across non-overlapping breadth partitions.",
  estimatedMinutes: 9,
  examDomain: "D1",
  taskStatementId: "1.2",
  taskStatementIds: ["1.2"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d1.orchestration.hub_and_spoke_routing",
    "d1.orchestration.isolated_subagent_context",
    "d1.orchestration.dynamic_complexity_dispatch",
    "d1.orchestration.breadth_partitioning_refinement",
  ],
  widgetEngineId: "orchestration-graph-lab",
  testItemIds: ["item-test-1-2-01", "item-test-1-2-02", "item-test-1-2-03", "item-test-1-2-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
