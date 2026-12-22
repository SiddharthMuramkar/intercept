import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-305",
    title: "Explore/Plan subagent startup context, spawn depth, and 6 permission modes",
    examTruth:
      "CCAR-F v1.2 Task 3.4 contrasts Plan Mode (multi-file architectural changes, multiple approaches) vs Direct Execution (scoped single-file fixes with clear repro traces), plus isolating discovery with the Explore subagent.",
    runtimeBehavior:
      "In live Claude Code docs: built-in Explore and Plan subagents skip CLAUDE.md and git status at startup and disallow Edit/Write/NotebookEdit. Default subagent spawn depth is CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=3 (v2.1.219+). Six permission modes exist: default, acceptEdits, plan, auto (interactive default v2.1.283+), dontAsk (recommended for CI), and bypassPermissions (refused under root/sudo).",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/permission-modes",
    additionalSourceUrls: ["https://code.claude.com/docs/en/sub-agents"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["3.4"],
  },
];
