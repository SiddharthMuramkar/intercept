import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-406",
    title: "Message Batches API limits, incompatible parameters, and retention window",
    examTruth:
      "CCAR-F v1.2 Task 4.5 tests architectural fit between synchronous Messages API and Message Batches API (up to 24-hour processing window, no guaranteed SLA, conceptual 50% savings, no multi-turn tool calls), SLA submission cadence, custom_id correlation, selective retry, and pre-batch sync sampling.",
    runtimeBehavior:
      "Live Message Batches accepts up to 100,000 requests or 256 MB per batch and retains .jsonl results for 29 days. Parameters incompatible with Batches include streaming output mode, fast mode (speed: 'fast'), server-side fallbacks, and multi-turn client tool loops inside a single batch request.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/api/http/messages/batches?version=2026-10-21",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.5"],
  },
];
