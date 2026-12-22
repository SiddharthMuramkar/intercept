import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-1-5",
  topicId: "topic-1-agentic-architecture",
  sortOrder: 5,
  slug: "agent-sdk-hooks",
  title: "Apply Agent SDK hooks for tool call interception and data normalization",
  subtitle:
    "Intercept unsafe calls in PreToolUse with deterministic precedence and exit-code rules, normalize heterogeneous tool payloads in PostToolUse, and avoid updatedInput replacement traps.",
  estimatedMinutes: 9,
  examDomain: "D1",
  taskStatementId: "1.5",
  taskStatementIds: ["1.5"],
  examScenarioId: "S1",
  primaryConceptIds: [
    "d1.hooks.pre_tool_policy_interception",
    "d1.hooks.post_tool_output_normalization",
    "d1.hooks.deterministic_vs_probabilistic_enforcement",
  ],
  widgetEngineId: "hook-lifecycle-sandbox",
  testItemIds: ["item-test-1-5-01", "item-test-1-5-02", "item-test-1-5-03", "item-test-1-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
