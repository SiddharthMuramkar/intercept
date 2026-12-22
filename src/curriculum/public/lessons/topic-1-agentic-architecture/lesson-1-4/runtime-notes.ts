import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-20",
    title: "allowedTools auto-approve semantics and subagent permissionMode inheritance",
    examTruth:
      "CCAR-F v1.2 Task 1.4 requires programmatic prerequisite gates for mandatory business rules (identity verification, refund ceilings), parallel multi-concern investigation, and structured human escalation summaries.",
    runtimeBehavior:
      "In Claude Code / Agent SDK (v2.1.267+), allowedTools only auto-approves listed tools—unlisted tools remain callable unless blocked by disallowedTools, AgentDefinition.tools, or settings deny rules paired with permissionMode: 'dontAsk'. Subagents inherit plan/acceptEdits/auto/bypassPermissions from the parent and never apply bypassPermissions directly.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/permissions",
    additionalSourceUrls: ["https://code.claude.com/docs/en/agent-sdk/subagents"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.4"],
  },
];
