import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-2-1",
  topicId: "topic-2-tool-design-mcp",
  sortOrder: 1,
  slug: "tool-descriptions-and-boundaries",
  title: "Design effective tool interfaces with clear descriptions and boundaries",
  subtitle:
    "Write unambiguous descriptions, eliminate overlapping catch-all tools, remove keyword conflicts from system prompts, and shape concise return contracts.",
  estimatedMinutes: 8,
  examDomain: "D2",
  taskStatementId: "2.1",
  taskStatementIds: ["2.1"],
  examScenarioId: "S3",
  primaryConceptIds: [
    "d2.tools.rich_tool_descriptions",
    "d2.tools.overlap_elimination_splitting",
    "d2.tools.system_prompt_keyword_conflicts",
    "d2.tools.agent_friendly_return_contracts",
  ],
  widgetEngineId: "tool-schema-workbench",
  testItemIds: ["item-test-2-1-01", "item-test-2-1-02", "item-test-2-1-03", "item-test-2-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
