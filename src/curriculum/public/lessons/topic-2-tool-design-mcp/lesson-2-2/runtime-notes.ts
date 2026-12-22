import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-202",
    title: "MCP 2026-07-28 error codes (-32602 vs -32002) and SEP-1303 validation errors",
    examTruth:
      "CCAR-F v1.2 Task 2.2 requires MCP isError signaling with structured errorCategory (transient/validation/business/permission), isRetryable (also spelled 'retriable: false' once in the guide), bounded local retry, and isError: false for valid empty query results.",
    runtimeBehavior:
      "In stateless MCP 2026-07-28, missing resources return JSON-RPC -32602 (previously -32002 in 2025-11-25) rather than an empty contents array, and input validation errors return as tool execution results with isError: true (SEP-1303) so the model can self-correct. Treat ToolAnnotations (readOnlyHint defaults to false) as untrusted hints.",
    verifiedAt: "2026-12-21",
    sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
    additionalSourceUrls: ["https://modelcontextprotocol.io/specification/2026-07-28/changelog"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["2.2"],
  },
];
