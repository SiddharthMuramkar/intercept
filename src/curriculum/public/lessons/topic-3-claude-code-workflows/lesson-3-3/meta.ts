import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-3",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 3,
  slug: "path-specific-rules",
  title: "Apply path-specific rules for conditional convention loading",
  subtitle:
    "Target scattered directories cleanly with .claude/rules/*.md YAML paths: globs, avoid root CLAUDE.md bloat, catch silent YAML parse failures, and handle post-/compact reloads.",
  estimatedMinutes: 8,
  examDomain: "D3",
  taskStatementId: "3.3",
  taskStatementIds: ["3.3"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d3.rules.path_glob_frontmatter",
    "d3.rules.scattered_file_targeting",
    "d3.rules.conditional_context_efficiency",
  ],
  widgetEngineId: "claude-config-cascade",
  testItemIds: ["item-test-3-3-01", "item-test-3-3-02", "item-test-3-3-03", "item-test-3-3-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
