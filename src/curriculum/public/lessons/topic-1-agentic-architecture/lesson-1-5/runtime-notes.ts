import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-21",
    title: "Shell-hook exit codes, PreToolUse deprecation, and updatedToolOutput",
    examTruth:
      "CCAR-F v1.2 Task 1.5 covers PreToolUse interception for deterministic blocking, PostToolUse output normalization across heterogeneous formats, and choosing hooks over prompt-only instructions for mandatory business rules.",
    runtimeBehavior:
      "In current Agent SDK / Claude Code hooks: exit code 2 blocks unconditionally (even if stdout JSON says 'allow'), while exit code 1 with invalid JSON fails open unless onFailure: 'block'. Top-level decision/reason are deprecated for PreToolUse (use hookSpecificOutput.permissionDecision). updatedToolOutput works for both built-in and MCP tools (prefer over legacy updatedMCPToolOutput), and updatedInput replaces the entire object.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/hooks",
    additionalSourceUrls: ["https://code.claude.com/docs/en/agent-sdk/hooks"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.5"],
  },
];
