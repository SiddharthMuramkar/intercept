import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-403",
    title:
      "Forced tool_choice ('any' / named tool) returns HTTP 400 on newer Claude 5.x/5.5 models",
    examTruth:
      "CCAR-F v1.2 Task 4.3 teaches using tool_use with JSON Schema and tool_choice ('any' or forced named tool) to guarantee schema-valid structured extraction.",
    runtimeBehavior:
      "On Claude Fable 5.2/5.1, Mythos 5.2/5.1, Opus 5.5, and Sonnet 5.5, tool_choice: 'any' and { type: 'tool', name } return HTTP 400. Use GA native structured outputs (output_config: { format: { type: 'json_schema', schema } }) for response JSON and tool_choice: 'auto' with strict: true tools for tool calls.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.3"],
  },
  {
    id: "RN-404",
    title:
      "Structured outputs cannot be combined with Citations (HTTP 400) and enforce grammar limits",
    examTruth:
      "CCAR-F v1.2 treats JSON Schema extraction and source attribution separately across Tasks 4.3 and 5.6.",
    runtimeBehavior:
      "Enabling citations: { enabled: true } alongside output_config.format returns HTTP 400. Grammar compilation also rejects recursive schemas, oneOf, not, numeric min/max constraints, and caps a request at 20 strict tools, 24 optional parameters, and 16 union-type parameters (anyOf / nullable unions).",
    verifiedAt: "2026-12-21",
    sourceUrl:
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/build-with-claude/citations"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.3", "5.6"],
  },
];
