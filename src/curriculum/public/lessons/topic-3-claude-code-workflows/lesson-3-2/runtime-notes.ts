import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-303",
    title: "Custom slash commands merged into skills",
    examTruth:
      "CCAR-F v1.2 Task 3.2 distinguishes team-shared project commands/skills from personal ~/.claude/ variants, SKILL.md frontmatter controls (context: fork, allowed-tools, argument-hint), and on-demand skills vs always-loaded CLAUDE.md.",
    runtimeBehavior:
      "In current Claude Code docs, custom commands have been merged into skills: legacy .claude/commands/<name>.md keeps working, and when a skill and command share the same name, the skill wins (overall scope order: Enterprise > Personal > Project). External Skills API / claude.ai uploads accept only 6 frontmatter keys (name, description, license, compatibility, metadata, allowed-tools). Note frontmatter uses kebab-case except when_to_use (snake_case).",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/skills",
    additionalSourceUrls: ["https://code.claude.com/docs/en/commands"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.2"],
  },
];
