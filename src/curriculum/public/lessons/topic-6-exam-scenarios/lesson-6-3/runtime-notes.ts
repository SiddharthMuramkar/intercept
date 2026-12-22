import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-603",
    title: "Task -> Agent tool rename and Citations API structured-output constraint",
    examTruth:
      'CCAR-F v1.2 Scenario 3 tests coordinator-subagent spawning using allowedTools: ["Task"] and AgentDefinition, parallel single-turn calls, explicit structured context handoffs, coverage-gap error propagation, and claim-source provenance with publication dates.',
    runtimeBehavior:
      "Late-2026 Claude Agent SDK releases renamed the spawning tool from Task to Agent (retaining migration guidance in SDK docs). On live Messages API calls, combining citations: {enabled: true} with output_config.format (native JSON Schema) returns HTTP 400—emit line-by-line cited text and parse structured objects in application code when both are needed.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/subagents",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/build-with-claude/citations"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.2", "1.3", "5.6"],
  },
];
