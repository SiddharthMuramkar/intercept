import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-2-3",
  topicId: "topic-2-tool-design-mcp",
  sortOrder: 3,
  slug: "tool-distribution-and-tool-choice",
  title: "Distribute tools appropriately across agents and configure tool choice",
  subtitle:
    "Scope each subagent to 4–5 least-privilege role tools, replace unconstrained tools with validated alternatives, grant narrow fast-path tools, and configure tool_choice cleanly.",
  estimatedMinutes: 9,
  examDomain: "D2",
  taskStatementId: "2.3",
  taskStatementIds: ["2.3"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d2.distribution.role_scoped_toolsets",
    "d2.distribution.constrained_tool_alternatives",
    "d2.distribution.scoped_fast_path_tools",
    "d2.distribution.tool_choice_modes",
  ],
  widgetEngineId: "tool-schema-workbench",
  testItemIds: ["item-test-2-3-01", "item-test-2-3-02", "item-test-2-3-03", "item-test-2-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
