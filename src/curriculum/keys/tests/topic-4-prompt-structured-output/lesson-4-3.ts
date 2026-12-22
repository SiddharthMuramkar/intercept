import "server-only";
import type { AssessmentItemKey } from "@/curriculum/schema";

export const itemKeys: readonly AssessmentItemKey[] = [
  {
    itemId: "item-test-4-3-01",
    correctOption: "C",
    winningRationale:
      "JSON Schema guarantees syntactic conformance (valid JSON, types, required keys) but cannot prevent semantic or calculation bugs. Pairing calculated_total with stated_total and conflict_detected plus deterministic code checks catches arithmetic mismatches reliably.",
    distractorRationales: {
      A: "Incorrect (DA-6): JSON Schema fully supports nested arrays; flattening destroys structure without checking math.",
      B: "Incorrect (DA-4): XML regex parsing is less reliable than structured JSON and still ignores arithmetic validity.",
      C: "Correct: Distinguishing syntax guarantees from semantic validation via reconciliation fields catches the $420 vs $450 mismatch.",
      D: "Incorrect (DA-6): Changing field types or minItems cannot make JSON Schema verify sums.",
    },
    distractorArchetype: "DA-1",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-01",
      B: "MIS-SCHEMA-01",
      D: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.schema.syntax_vs_semantic_guarantee",
    secondaryConceptIds: ["d4.validation.self_correction_conflict_fields"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-3-02",
    correctOption: "A",
    winningRationale:
      "Under CCAR-F v1.2 Task 4.3, tool_choice ('any' or forced named tool) ensures Claude calls an extraction tool rather than responding with free-form prose. (Runtime Note RN-403 explains output_config.format on newer Claude 5.x/5.5 models.)",
    distractorRationales: {
      A: "Correct: Forcing tool_choice eliminates prose-only responses for structured extraction per CCAR-F v1.2 canon.",
      B: "Incorrect (DA-2): Regex stripping prose still fails whenever no tool_use block was emitted at all.",
      C: "Incorrect (DA-4): Removing descriptions degrades extraction accuracy without enforcing tool invocation.",
      D: "Incorrect (DA-6): Tight max_tokens truncates JSON payloads and causes incomplete responses.",
    },
    distractorArchetype: "DA-4",
    distractorMisconceptions: {
      B: "MIS-SCHEMA-01",
      C: "MIS-TOOL-01",
      D: "MIS-LOOP-01",
    },
    primaryConceptId: "d4.schema.tool_choice_extraction_forcing",
    secondaryConceptIds: ["d4.schema.syntax_vs_semantic_guarantee"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-3-03",
    correctOption: "D",
    winningRationale:
      "Marking potentially absent fields as optional/nullable prevents the schema itself from coercing Claude to fabricate placeholder PO numbers or dates when source documents omit them.",
    distractorRationales: {
      A: "Incorrect (DA-7): Sentinel strings masquerade as valid data downstream and still invite inconsistent guessing.",
      B: "Incorrect (DA-2): Majority voting over fabricated guesses amplifies hallucination rather than eliminating it.",
      C: "Incorrect (DA-4): Dropping structured schemas forfeits syntax reliability unnecessarily.",
      D: "Correct: Nullable/optional fields paired with clear null instructions prevent fabrication on sparse documents.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-02",
      B: "MIS-SCHEMA-02",
      C: "MIS-SCHEMA-01",
    },
    primaryConceptId: "d4.schema.nullable_anti_fabrication",
    secondaryConceptIds: ["d4.validation.retry_limits_absent_data"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
      "https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules",
    ],
    verifiedAt: "2026-12-21",
  },
  {
    itemId: "item-test-4-3-04",
    correctOption: "B",
    winningRationale:
      "Adding 'unclear' / 'other' plus a companion detail string preserves clean categorical analytics while capturing novel charge types faithfully without misclassifying them.",
    distractorRationales: {
      A: "Incorrect (DA-5): Dropping enums fragments analytics across inconsistent spellings and synonyms.",
      B: "Correct: Extensible ambiguity enums plus detail text and normalization rules handle novel charges cleanly.",
      C: "Incorrect (DA-7): Defaulting novel charges to 'equipment' silently corrupts financial reporting.",
      D: "Incorrect (DA-5): Rejecting entire invoices over one new surcharge creates unnecessary processing failures.",
    },
    distractorArchetype: "DA-7",
    distractorMisconceptions: {
      A: "MIS-SCHEMA-02",
      C: "MIS-SCHEMA-02",
      D: "MIS-VALID-01",
    },
    primaryConceptId: "d4.schema.extensible_ambiguity_enums",
    secondaryConceptIds: ["d4.schema.nullable_anti_fabrication"],
    taskStatementId: "4.3",
    examDomain: "D4",
    sourceRefs: [
      "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf",
    ],
    verifiedAt: "2026-12-21",
  },
];
