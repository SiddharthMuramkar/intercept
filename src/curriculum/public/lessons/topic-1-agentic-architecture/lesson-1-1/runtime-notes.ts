import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-16",
    title: "Additional live stop_reason values beyond tool_use and end_turn",
    examTruth:
      "CCAR-F v1.2 Task 1.1 focuses on inspecting stop_reason ('tool_use' vs. 'end_turn') to drive loop execution and avoiding text-presence, natural-language sentinel, or arbitrary iteration-cap termination.",
    runtimeBehavior:
      "Live Messages API and Agent SDK runtimes also emit 'pause_turn' (server-tool loop hit its 10-iteration cap—append assistant content unchanged with NO new user message), 'refusal' (arrives as HTTP 200 with structured stop_details), 'model_context_window_exceeded', and 'tool_deferred' (when a PreToolUse hook returns permissionDecision: 'defer' in headless -p runs).",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
    additionalSourceUrls: ["https://code.claude.com/docs/en/hooks"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["1.1"],
  },
];
