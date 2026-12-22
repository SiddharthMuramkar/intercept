import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-4-01",
    correctOption: "D",
    winningRationale:
      "Effective retry-with-error-feedback gives Claude all three elements—original source document, failed JSON output, and exact validation errors—inside a bounded retry loop so the model can repair the exact defect grounded in evidence.",
    distractorRationales: {
      A: "Incorrect (DA-4): Omitting the source document and error details forces blind guesswork.",
      B: "Incorrect (DA-4): Dropping the original source leaves Claude unable to verify factual corrections.",
      C: "Incorrect (DA-6): Repeating the identical prompt without feedback wastes turns reproducing the same mistake.",
      D: "Correct: Source + failed JSON + exact validation errors turn retries into targeted corrections.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-VALID-01",
      B: "MIS-VALID-01",
      C: "MIS-VALID-01",
    },
    primaryConceptId: "d4.validation.retry_with_error_feedback",
    secondaryConceptIds: ["d4.schema.syntax_vs_semantic_guarantee"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-4-02",
    correctOption: "C",
    winningRationale:
      "Retry loops fix format, schema, and calculation mistakes—never genuinely absent source data. Continuing to nag Claude for missing values wastes effort and induces hallucination; return null and route appropriately.",
    distractorRationales: {
      A: "Incorrect (DA-6): More retries raise pressure to invent a missing value that never existed in the PDF.",
      B: "Incorrect (DA-7): Removing the document actively induces hallucinated vendor patterns.",
      C: "Correct: Stopping retries on absent data prevents fabrication and routes missing artifacts to the right workflow.",
      D: "Incorrect (DA-7): Substituting the invoice number corrupts downstream compliance records silently.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-VALID-01",
      B: "MIS-SCHEMA-02",
      D: "MIS-SCHEMA-02",
    },
    primaryConceptId: "d4.validation.retry_limits_absent_data",
    secondaryConceptIds: ["d4.schema.nullable_anti_fabrication"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-4-03",
    correctOption: "B",
    winningRationale:
      "Recording both the recomputed line-item sum (calculated_total) and the printed invoice total (stated_total) with a conflict_detected flag makes discrepancies explicit and machine-checkable so semantic errors never slip past schema validation.",
    distractorRationales: {
      A: "Incorrect (DA-1): Trusting a single unverified total hides printing typos and arithmetic extraction mistakes.",
      B: "Correct: Paired reconciliation fields expose discrepancies cleanly for deterministic verification.",
      C: "Incorrect (DA-7): Removing line items destroys auditability instead of catching conflicts.",
      D: "Incorrect (DA-1): Unstructured prose notes are unreliable for automated downstream routing.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-01",
      C: "MIS-SCHEMA-01",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.validation.self_correction_conflict_fields",
    secondaryConceptIds: ["d4.schema.syntax_vs_semantic_guarantee"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-4-04",
    correctOption: "A",
    winningRationale:
      "Storing structured `detected_pattern` metadata on every finding lets teams aggregate false-positive dismissal clusters by rule pattern and tighten or disable noisy checks based on evidence.",
    distractorRationales: {
      A: "Correct: Structured detected_pattern tags turn scattered dismissals into actionable rule-tuning analytics.",
      B: "Incorrect (DA-3): Archiving whole repo trees bloats storage without categorizing noisy finding rules.",
      C: "Incorrect (DA-3): Random UUIDs cannot aggregate recurring dismissal clusters.",
      D: "Incorrect (DA-2): Sentiment scoring measures frustration without identifying which rule fired falsely.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-PROMPT-01",
      C: "MIS-PROMPT-01",
      D: "MIS-PROMPT-01",
    },
    primaryConceptId: "d4.validation.dismissal_pattern_analytics",
    secondaryConceptIds: ["d4.prompting.noisy_category_triage"],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
