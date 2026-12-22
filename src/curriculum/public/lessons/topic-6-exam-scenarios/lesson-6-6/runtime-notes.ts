import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-607",
    title: "GA output_config.format vs forced tool_choice HTTP 400 on thinking models",
    examTruth:
      "CCAR-F v1.2 Tasks 2.3 and 4.3 test tool_use paired with JSON Schema and tool_choice ('auto', 'any', or named tool) to enforce schema syntax—while explicitly noting JSON Schema guarantees syntax, never semantic accuracy.",
    runtimeBehavior:
      "Live Anthropic APIs provide GA native structured outputs via output_config.format (constrained decoding). Combining forced tool_choice (any or named tool) with thinking enabled returns HTTP 400 on newer Claude models—prefer output_config.format for extraction or strict: true on tool definitions with tool_choice: 'auto', and keep nullable fields explicit under grammar limits.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.3", "4.3"],
  },
  {
    id: "RN-608",
    title: "Message Batches API out-of-order custom_id & Citations incompatibility",
    examTruth:
      "CCAR-F v1.2 Tasks 4.5 and 5.6 test Message Batches API for latency-tolerant extraction pipelines (matching results via custom_id, selective failed-only retries, pre-batch sync tuning) and preserving structured claim-source provenance.",
    runtimeBehavior:
      "Batch responses arrive out of order within the async SLA window (up to 24 hours), so pipelines must key every result by custom_id and resubmit only errored entries. When extracting with live Citations API (citations: {enabled: true}), note that pairing citations with output_config.format returns HTTP 400—emit line-by-line cited fields and parse structured records in code.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/build-with-claude/citations"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.5", "5.6"],
  },
];
