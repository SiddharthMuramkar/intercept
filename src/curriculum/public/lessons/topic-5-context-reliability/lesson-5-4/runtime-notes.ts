import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-505",
    title: "Long-running harness artifacts and /compact behavior in Claude Code",
    examTruth:
      "CCAR-F v1.2 Task 5.4 covers subagent isolation for discovery, scratchpad files, phase summaries injected into the next phase's initial context, crash-recovery manifests, and /compact during extended exploration.",
    runtimeBehavior:
      "In current Claude Code releases, /compact summarizes verbose turn history while preserving CLAUDE.md instructions loaded from disk. Pairing /compact with durable workspace files (progress notes, JSON manifests) avoids losing exact symbol paths across multi-hour refactors.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://code.claude.com/docs/en/memory",
    additionalSourceUrls: [
      "https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.4"],
  },
];
