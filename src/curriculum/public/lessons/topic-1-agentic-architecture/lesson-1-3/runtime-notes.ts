import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-18",
    title: 'Subagent spawn tool renamed from "Task" to "Agent" in late-2026 runtimes',
    examTruth:
      'CCAR-F v1.2 Task 1.3 specifies including "Task" in the coordinator\'s allowedTools alongside AgentDefinition entries to spawn subagents.',
    runtimeBehavior:
      'Before Claude Code v2.1.63, tool_use blocks emitted "Task". Current Agent SDK runtimes renamed the tool to "Agent" while keeping "Task" accepted as a backward-compatible alias in system:init tool lists. Match both ("Task", "Agent") in event parsers.',
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/subagents",
    additionalSourceUrls: ["https://code.claude.com/docs/en/agent-sdk/typescript"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.3"],
  },
  {
    id: "RN-19",
    title:
      "Agent SDK spawning limits: in-process MCP servers, maxTurns: 0, maxBudgetUsd: 0, and env",
    examTruth:
      "CCAR-F v1.2 tests coordinator allowedTools configuration, parallel turn spawning, explicit context passing, and goal-oriented delegation.",
    runtimeBehavior:
      "In TS Agent SDK v0.3.327+, createSdkMcpServer() placed inside AgentDefinition.mcpServers is ignored (register it in top-level Options.mcpServers). Setting maxTurns: 0 means unlimited turns, maxBudgetUsd: 0 fails startup, and passing env replaces the entire subprocess env unless you spread ...process.env.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://code.claude.com/docs/en/agent-sdk/configuration",
    additionalSourceUrls: ["https://code.claude.com/docs/en/agent-sdk/typescript"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.3"],
  },
];
