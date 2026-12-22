import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-2-5",
  topicId: "topic-2-tool-design-mcp",
  sortOrder: 5,
  slug: "builtin-tools-selection",
  title: "Select and apply built-in tools (Read, Write, Edit, Bash, Grep, Glob) effectively",
  subtitle:
    "Match content searches to Grep, path patterns to Glob, fall back from non-unique Edit anchors to Read + Write, and trace codebases incrementally.",
  estimatedMinutes: 7,
  examDomain: "D2",
  taskStatementId: "2.5",
  taskStatementIds: ["2.5"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d2.builtins.grep_vs_glob_discovery",
    "d2.builtins.edit_anchor_and_write_fallback",
    "d2.builtins.incremental_codebase_tracing",
  ],
  widgetEngineId: "mcp-protocol-inspector",
  testItemIds: ["item-test-2-5-01", "item-test-2-5-02", "item-test-2-5-03", "item-test-2-5-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
