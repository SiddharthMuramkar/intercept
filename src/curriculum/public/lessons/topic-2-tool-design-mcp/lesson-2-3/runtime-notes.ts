import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-203",
    title:
      "Forced tool_choice returns HTTP 400 on newer Claude 5.5 models and manual extended thinking",
    examTruth:
      "CCAR-F v1.2 Task 2.3 tests tool_choice modes 'auto' (model decides), 'any' (must call at least one tool), and forced named tool {'type':'tool','name':'...'} (guarantees a specific first-step tool call).",
    runtimeBehavior:
      "In the live Messages API (late 2026), forced tool_choice ('any' or named 'tool') returns HTTP 400 invalid_request_error on Claude Opus 5.5, Sonnet 5.5, Fable 5.1-5.2, Mythos 5.1-5.2, and whenever manual extended thinking (thinking: enabled) is active. On models supporting forced calls with adaptive thinking, forcing skips thinking. Also place disable_parallel_tool_use inside tool_choice (not top level), never combine strict: true with code_execution in allowed_callers, and never combine defer_loading: true with cache_control.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/api/errors",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.3"],
  },
];
