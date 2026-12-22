import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-2-4",
  topicId: "topic-2-tool-design-mcp",
  sortOrder: 4,
  slug: "integrate-mcp-servers-and-resources",
  title: "Integrate MCP servers into Claude Code and agent workflows",
  subtitle:
    "Separate VCS-shared .mcp.json (with environment variable expansion) from personal ~/.claude.json, expose catalogs as MCP Resources, and choose community vs custom servers.",
  estimatedMinutes: 9,
  examDomain: "D2",
  taskStatementId: "2.4",
  taskStatementIds: ["2.4"],
  examScenarioId: "S4",
  primaryConceptIds: [
    "d2.mcp.config_scoping_env_expansion",
    "d2.mcp.resources_for_content_catalogs",
    "d2.mcp.server_selection_discoverability",
  ],
  widgetEngineId: "mcp-protocol-inspector",
  testItemIds: ["item-test-2-4-01", "item-test-2-4-02", "item-test-2-4-03", "item-test-2-4-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
