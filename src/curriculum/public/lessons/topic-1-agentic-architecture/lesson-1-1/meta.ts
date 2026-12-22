import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-1",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 1,
  slug: "agentic-loops",
  title: "Design and implement agentic loops for autonomous task execution",
  subtitle:
    "Drive multi-turn tool execution reliably with stop_reason state transitions, single-turn tool_result bundling, and dynamic model-driven tool selection.",
  estimatedMinutes: 8,
  examDomain: "D1",
  taskStatementId: "1.1",
  taskStatementIds: ["1.1"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d1.loop.stop_reason_control",
    "d1.loop.tool_result_appending",
    "d1.loop.dynamic_tool_selection",
    "d1.loop.termination_antipatterns",
  ],
  widgetEngineId: "agent-loop-stepper",
  testItemIds: ["item-test-1-1-01", "item-test-1-1-02", "item-test-1-1-03", "item-test-1-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
