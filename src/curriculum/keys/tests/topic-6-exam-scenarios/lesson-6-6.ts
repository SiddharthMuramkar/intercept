import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-6-6-01",
    correctOption: "B",
    winningRationale:
      'For pure structured extraction in CCAR-F v1.2, force tool_use schema conformance (any or named tool) rather than auto prose, mark fields that may be absent from source docs as nullable/optional to prevent fabrication, and provide an "other" enum value paired with a free-text detail field for unexpected charges.',
    distractorRationales: {
      A: "Incorrect (DA-1): tool_choice 'auto' still permits free-form prose, and placeholder guessing corrupts downstream records with fabricated identifiers.",
      B: "Correct: Forced schema extraction, nullable absent-capable fields, and extensible 'other'+detail enums preserve syntax and factual honesty.",
      C: "Incorrect (DA-4): Required non-null schemas force fabrication, and fragile regex heuristics cannot reliably separate fake PO strings from real ones.",
      D: "Incorrect (DA-6): Abandoning schemas for free-form markdown breaks downstream programmatic ingestion and drops structural guarantees.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      A: "MIS-TOOL-06",
      C: "MIS-SCHEMA-02",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.schema.nullable_anti_fabrication",
    secondaryConceptIds: [
      "d4.schema.extensible_ambiguity_enums",
      "d2.distribution.tool_choice_modes",
    ],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-6-02",
    correctOption: "C",
    winningRationale:
      "JSON Schema guarantees syntax, never arithmetic truth. Pipelines catch semantic errors by extracting calculated_total alongside stated_total with conflict_detected. Fixable errors receive bounded retries carrying source doc, failed JSON, and exact validator errors; genuinely absent data stops immediately with null, and detected_pattern logs guide prompt tuning.",
    distractorRationales: {
      A: "Incorrect (DA-6): Blind retries omit diagnostic error feedback, repeat mistakes, and wrongly treat syntactic validity as proof of semantic accuracy.",
      B: "Incorrect (DA-6): Schema type checks miss sum mismatches, and retrying genuinely absent tax IDs coerces hallucinated identifiers.",
      C: "Correct: Semantic reconciliation, context-rich bounded retries, absent-data stops, and detected_pattern tracking solve both math and loop failures.",
      D: "Incorrect (DA-6): Silently overwriting stated_total destroys audit visibility into real vendor invoice errors that accounting must inspect.",
    },
    distractorArchetype: "DA-6",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-01",
      B: "MIS-VALID-01",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.validation.retry_with_error_feedback",
    secondaryConceptIds: [
      "d4.validation.retry_limits_absent_data",
      "d4.validation.self_correction_conflict_fields",
    ],
    taskStatementId: "4.4",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-6-03",
    correctOption: "D",
    winningRationale:
      "Because Message Batches API responses arrive out of order asynchronously, pipelines must correlate items by custom_id and resubmit only failed entries after refining the schema and 2–4 varied few-shot layout examples on a small synchronous sample first. Real-time portal uploads remain synchronous.",
    distractorRationales: {
      A: "Incorrect (DA-6): Resubmitting 14,000 items for 30 failures wastes massive compute, and array-index matching scrambles out-of-order results.",
      B: "Incorrect (DA-7): Interactive portal uploads require low synchronous latency and should not wait inside an asynchronous batch queue.",
      C: "Incorrect (DA-2): Building a custom neural OCR/extraction network over-engineers a workload solved by few-shot prompting and Message Batches.",
      D: "Correct: Pre-batch sync tuning with varied few-shot examples, custom_id correlation, selective retries, and sync interactive routing fit every constraint.",
    },
    distractorArchetype: "DA-2",
    distractorMisconceptions: {
      A: "MIS-BATCH-02",
      B: "MIS-BATCH-01",
      C: "MIS-PROMPT-02",
    },
    primaryConceptId: "d4.batch.custom_id_correlation_selective_retry",
    secondaryConceptIds: [
      "d4.batch.pre_batch_sync_sample_refinement",
      "d4.fewshot.varied_document_layout_generalization",
    ],
    taskStatementId: "4.5",
    examDomain: "D4",
    sourceRefs: [
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      "https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-6-6-04",
    correctOption: "A",
    winningRationale:
      "Blended aggregate scores conceal catastrophic field- or document-type failure modes (like 64% handwritten repair accuracy). Reliable extraction segments accuracy by doc type and field, calibrates field-level confidence thresholds against labeled evaluation sets, runs stratified random audits across high-confidence records, and retains source provenance excerpts.",
    distractorRationales: {
      A: "Correct: Segmented validation, labeled threshold calibration, stratified high-confidence audits, and preserved provenance catch silent drift.",
      B: "Incorrect (DA-3): Lowering an uncalibrated cutoff merely hides errors while keeping blind reliance on the misleading 97% aggregate average.",
      C: "Incorrect (DA-6): Reviewing 100% of records eliminates automation value and discarding provenance removes auditability on resolved claims.",
      D: "Incorrect (DA-3): Raising an uncalibrated global cutoff over-escalates easy typed contracts without fixing doc-type blind spots or drift monitoring.",
    },
    distractorArchetype: "DA-3",
    distractorMisconceptions: {
      B: "MIS-CAL-01",
      C: "MIS-PROV-01",
      D: "MIS-CAL-01",
    },
    primaryConceptId: "d5.calibration.segmented_accuracy_validation",
    secondaryConceptIds: [
      "d5.calibration.stratified_random_audit_sampling",
      "d5.provenance.claim_source_mapping_preservation",
    ],
    taskStatementId: "5.5",
    examDomain: "D5",
    sourceRefs: [
      "https://platform.claude.com/docs/en/test-and-evaluate/develop-tests",
      "https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents",
    ],
    verifiedAt: "2026-12-21",
  },
];
