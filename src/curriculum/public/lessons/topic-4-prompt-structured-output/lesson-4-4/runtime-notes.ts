import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-405",
    title: "Check stop_reason for 'refusal' and 'max_tokens' before parsing structured JSON",
    examTruth:
      "CCAR-F v1.2 Task 4.4 focuses on retry-with-error-feedback loops, knowing when retries cannot fix genuinely absent data, extracting reconciliation conflict fields, and tracking detected_pattern metadata.",
    runtimeBehavior:
      "Always inspect response.stop_reason before calling JSON.parse(). Under 'max_tokens' (which counts both adaptive thinking tokens and visible output), JSON may be truncated; under 'refusal' (returned as HTTP 200 with structured stop_details), the refusal message overrides schema constraints.",
    verifiedAt: "2026-12-21",
    sourceUrl:
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting",
    additionalSourceUrls: [
      "https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback",
    ],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["4.4"],
  },
];
