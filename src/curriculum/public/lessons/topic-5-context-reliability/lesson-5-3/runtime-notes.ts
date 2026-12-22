import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-504",
    title: "Durable coordinator checkpoints for long-running multi-agent research",
    examTruth:
      "CCAR-F v1.2 Task 5.3 focuses on structured error envelopes (failure_type, attempted_query, partial_results, alternatives), access failure vs. valid empty distinction, local transient retries, graceful partial synthesis, and coverage-gap annotations.",
    runtimeBehavior:
      "In production multi-agent systems, Anthropic's engineering guidance pairs structured subagent failure envelopes with durable checkpoints so coordinators can resume failed research branches without repeating healthy sibling tool calls.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://www.anthropic.com/engineering/multi-agent-research-system",
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.3"],
  },
];
