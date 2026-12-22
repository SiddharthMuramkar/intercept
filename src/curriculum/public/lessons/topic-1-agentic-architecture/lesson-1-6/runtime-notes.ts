import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-22",
    title: "Multi-agent token multiplier vs. prompt chaining on coupled tasks",
    examTruth:
      "CCAR-F v1.2 Task 1.6 tests choosing fixed sequential prompt chaining for predictable workflows, dynamic adaptive decomposition for open-ended legacy investigations, and per-file local passes plus a cross-file integration pass for large code reviews.",
    runtimeBehavior:
      "Anthropic's multi-agent engineering benchmarks report roughly ~15x chat-equivalent token usage for full multi-agent fan-out. Reserve parallel subagents for genuinely independent breadth-first work; keep tightly coupled multi-file edits sequential inside a single prompt chain.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://www.anthropic.com/engineering/multi-agent-research-system",
    additionalSourceUrls: ["https://www.anthropic.com/engineering/building-effective-agents"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.6"],
  },
];
