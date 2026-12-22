import type { LessonMeta } from "@/curriculum/schema";

export const lessonMeta: LessonMeta = {
  lessonId: "lesson-3-2",
  topicId: "topic-3-claude-code-workflows",
  sortOrder: 2,
  slug: "custom-commands-and-skills",
  title: "Create and configure custom slash commands and skills",
  subtitle:
    "Share team workflows through project .claude/skills/ and understand the commands-into-skills merge, collision precedence, context: fork isolation, allowed-tools, and external spec limits.",
  estimatedMinutes: 8,
  examDomain: "D3",
  taskStatementId: "3.2",
  taskStatementIds: ["3.2"],
  examScenarioId: "S2",
  primaryConceptIds: [
    "d3.skills.command_and_skill_scoping",
    "d3.skills.frontmatter_isolation_controls",
    "d3.skills.ondemand_skills_vs_claude_md",
  ],
  widgetEngineId: "claude-config-cascade",
  testItemIds: ["item-test-3-2-01", "item-test-3-2-02", "item-test-3-2-03", "item-test-3-2-04"],
  blueprintVersion: "1.2",
  contentVersion: 1,
  status: "verified",
};
