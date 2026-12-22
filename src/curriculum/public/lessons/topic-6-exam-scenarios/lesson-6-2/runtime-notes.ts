import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-602",
    title: "5-tier settings precedence, skills/commands merge, and @import loading",
    examTruth:
      "CCAR-F v1.2 Scenario 2 tests choosing among CLAUDE.md (preference), settings permission rules (hard prohibition), and hooks (must-run action), scoping shared conventions in VCS vs ~/.claude/, targeting scattered files via .claude/rules/ paths: globs, and knowing when to enter plan mode.",
    runtimeBehavior:
      "Live Claude Code resolves settings across Managed > CLI --settings > Project Local > Shared Project > User. Permissions and hooks inside ~/.claude.json are ignored; @import directives expand eagerly at startup (up to 4 hops) and never save startup tokens. Custom .claude/commands/ files have converged into .claude/skills/<name>/SKILL.md while preserving legacy command compatibility.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/settings",
    additionalSourceUrls: [
      "https://code.claude.com/docs/en/memory",
      "https://code.claude.com/docs/en/skills",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.1", "3.2", "3.3"],
  },
];
