import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-17",
    title: "Isolated subagent context and AgentDefinition boundaries in late-2026 SDKs",
    examTruth:
      "CCAR-F v1.2 Task 1.2 requires hub-and-spoke coordinator ownership of routing, aggregation, and error handling, explicit context handoff because subagents never inherit coordinator history, and non-overlapping breadth partitioning.",
    runtimeBehavior:
      "In Claude Agent SDK (TS v0.3.x / Python v0.2.x), spawned subagents start with a clean isolated context window and cannot spawn nested subagents themselves. Only coordinator-side orchestration decides follow-up refinement rounds and merges structured subagent outputs.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/subagents",
    additionalSourceUrls: ["https://www.anthropic.com/engineering/multi-agent-research-system"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.2"],
  },
];
