import type { RuntimeNote } from "@/curriculum/schema";

export const runtimeNotes: readonly RuntimeNote[] = [
  {
    id: "RN-507",
    title: "Citations API contract and structured JSON incompatibility (HTTP 400)",
    examTruth:
      "CCAR-F v1.2 Task 5.6 tests structured claim-source mappings (URLs, document names, excerpts), publication/collection dates, annotating conflicting credible statistics in well-established vs. contested sections, and format-matched synthesis rendering.",
    runtimeBehavior:
      "On live Messages API endpoints, citations: {enabled: true} is all-or-nothing per request across documents (or search_result blocks), and cited_text does not count toward output tokens. Combining citations with output_config.format (JSON schema) returns HTTP 400—work around this by prompting line-by-line 'field: value' outputs with citations enabled and reconstructing structured JSON in code.",
    verifiedAt: "2026-12-22",
    sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/citations",
    additionalSourceUrls: ["https://platform.claude.com/docs/en/build-with-claude/search-results"],
    examBlueprintVersion: "1.2",
    scope: "runtime-note",
    affectedTaskStatements: ["5.6"],
  },
];
