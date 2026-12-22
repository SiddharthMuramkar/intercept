import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-1",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 1,
  slug: "claude-md-hierarchy-and-enforcement",
  title: "Configure CLAUDE.md hierarchy, settings permissions, and hooks",
  subtitle:
    "Layer the 5-tier CLAUDE.md and settings cascade cleanly, audit loaded files with /memory, and apply the CCAR-F v1.2 enforcement triad: preferences vs prohibitions vs must-run hooks.",
  estimatedMinutes: 10,
  examDomain: "D3",
  taskStatementId: "3.1",
  taskStatementIds: ["3.1"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d3.config.claude_md_hierarchy_scoping",
    "d3.config.modular_imports_and_rules",
    "d3.config.settings_permission_rules",
    "d3.config.enforcement_triad_selection",
  ],
  widgetEngineId: "claude-config-cascade",
  testItemIds: ["item-test-3-1-01", "item-test-3-1-02", "item-test-3-1-03", "item-test-3-1-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
