import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-6-3",
  topicId: "topic-6-exam-scenarios",
  sortOrder: 3,
  slug: "scenario-3-multi-agent-research",
  title: "Exam Scenario 3: Multi-Agent Research System",
  subtitle:
    "Synthesize D1 hub-and-spoke spawning and parallel fan-out, D2 least-privilege MCP tool contracts, and D5 structured error propagation plus temporal provenance across isolated research subagents.",
  estimatedMinutes: 10,
  examDomain: null,
  taskStatementId: null,
  taskStatementIds: ["1.2", "1.3", "2.1", "2.2", "2.3", "5.1", "5.3", "5.6"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d1.orchestration.hub_and_spoke_routing",
    "d1.subagents.task_tool_spawning",
    "d1.subagents.parallel_turn_fanout",
    "d5.errors.structured_subagent_propagation",
    "d5.provenance.temporal_conflict_annotation",
  ],
  widgetEngineId: "orchestration-graph-lab",
  testItemIds: ["item-test-6-3-01", "item-test-6-3-02", "item-test-6-3-03", "item-test-6-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
