import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-601",
    title: "PreToolUse precedence, exit code 2 vs 1, and full-object updatedInput",
    examTruth:
      "CCAR-F v1.2 Scenario 1 tests architectural separation: programmatic identity verification before refunds, PreToolUse interception of policy ceilings, PostToolUse normalization of heterogeneous backend payloads, and structured human escalation handoffs.",
    runtimeBehavior:
      "On live Agent SDK and Claude Code runtimes, multiple PreToolUse hooks resolve by most-restrictive-wins (deny > defer > ask > allow), static deny rules still execute even when a hook returns allow, exit code 2 blocks unconditionally, exit code 1 with invalid output fails open unless fail-closed handling is set, and updatedInput replaces the entire tool_input object rather than merging a partial patch.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/hooks",
    additionalSourceUrls: ["https://code.claude.com/docs/en/hooks"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.4", "1.5"],
  },
];
