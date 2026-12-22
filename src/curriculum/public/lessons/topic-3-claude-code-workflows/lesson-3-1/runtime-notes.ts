import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-301",
    title: "@path import hop cap (4 hops) and native AGENTS.md loading",
    examTruth:
      "CCAR-F v1.2 Task 3.1 tests CLAUDE.md hierarchy scoping (user, project, subdirectory), modular @import organization, /memory auditing, and choosing CLAUDE.md vs settings permissions vs hooks.",
    runtimeBehavior:
      "In live Claude Code docs (v2.1.277+): @path imports expand eagerly up to a maximum depth of 4 hops (not 5). AGENTS.md is read natively when no CLAUDE.md, .claude/CLAUDE.md, or CLAUDE.local.md exists above cwd; adding a gitignored CLAUDE.local.md silently suppresses AGENTS.md under default settings.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/memory",
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.1"],
  },
  {
    id: "RN-302",
    title: "5-tier settings stack, ~/.claude.json trap, and default permission mode",
    examTruth:
      "Settings permission rules (deny > ask > allow) enforce hard prohibitions across scopes and override narrower allow rules.",
    runtimeBehavior:
      "Interactive terminal/VS Code defaults to auto permission mode (v2.1.283+), while claude -p and the Agent SDK default to Manual (default, v2.1.302+). ~/.claude.json stores account state, workspace trust, and MCP servers—never permissions or hooks.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/settings",
    additionalSourceUrls: [
      "https://code.claude.com/docs/en/permissions",
      "https://code.claude.com/docs/en/permission-modes",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.1"],
  },
];
