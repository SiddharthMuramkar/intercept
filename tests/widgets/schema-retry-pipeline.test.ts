import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { engine } from "@/widgets/engines/schema-retry-pipeline/engine";
import type { SchemaRetryPipelineConfig } from "@/widgets/engines/schema-retry-pipeline/schema";

const sampleConfig: SchemaRetryPipelineConfig = {
  widgetId: "widget-test-schema-retry",
  scenarioLabel: "Invoice Extraction Pipeline",
  initialStepIndex: 0,
  initialDocId: "sparse_vendor_note",
  nodes: [
    { id: "node_source_doc", label: "Source Doc" },
    { id: "node_extract", label: "Structured Extract" },
    { id: "node_schema_gate", label: "JSON Schema Gate" },
    { id: "node_semantic_check", label: "Semantic Check" },
    { id: "node_retry_loop", label: "Retry / Escalate" },
  ],
  files: [
    {
      fileId: "invoice-schema.json",
      filename: "invoice-schema.json",
      language: "json",
      lines: [
        "{",
        '  "type": "object",',
        '  "required": ["vendor_name", "stated_total", "calculated_total", "conflict_detected"],',
        '  "properties": {',
        '    "po_number": { "type": ["string", "null"] },',
        '    "category": { "enum": ["freight", "storage", "unclear", "other"] }',
        "  }",
        "}",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_source_doc",
      title: "Read source document",
      summary: "Inspect which fields exist and which are absent.",
    },
    {
      stepIndex: 1,
      nodeId: "node_extract",
      title: "Run structured extraction",
      summary: "Apply tool_choice and schema constraints.",
    },
    {
      stepIndex: 2,
      nodeId: "node_schema_gate",
      title: "Validate JSON syntax",
      summary: "Schema guarantees syntax only, not arithmetic truth.",
    },
    {
      stepIndex: 3,
      nodeId: "node_semantic_check",
      title: "Run semantic reconciliation",
      summary: "Compare calculated_total against stated_total.",
    },
    {
      stepIndex: 4,
      nodeId: "node_retry_loop",
      title: "Decide retry vs null stop",
      summary: "Retry with error feedback only on fixable errors.",
    },
  ],
  documents: [
    {
      id: "clean_invoice",
      label: "Clean Invoice",
      excerpt: "Vendor: Northstar. PO: PO-8812. Items: $200 + $220. Total: $420.",
      absentFields: [],
      hasMathMismatch: false,
      hasAmbiguousCategory: false,
    },
    {
      id: "sparse_vendor_note",
      label: "Sparse Note (no PO)",
      excerpt: "Vendor: Harbor Supply. Items: $150 + $50. Total: $200. (No PO mentioned.)",
      absentFields: ["po_number"],
      hasMathMismatch: false,
      hasAmbiguousCategory: false,
    },
    {
      id: "math_mismatch",
      label: "Math Mismatch",
      excerpt: "Vendor: Metro Rail. Items: $200 + $220 ($420). Stated total: $450.",
      absentFields: [],
      hasMathMismatch: true,
      hasAmbiguousCategory: false,
    },
    {
      id: "ambiguous_category",
      label: "Ambiguous Category",
      excerpt: "Vendor: Dockside. Fee: 'temporary cold-chain surcharge' $90.",
      absentFields: [],
      hasMathMismatch: false,
      hasAmbiguousCategory: true,
    },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      docId: "sparse_vendor_note",
      toolChoiceMode: "auto",
      nullableOptionalFields: true,
      extensibleAmbiguityEnum: true,
      semanticCrossCheck: true,
      retryWithErrorFeedback: true,
      skipAbsentDataRetry: true,
      trackDetectedPattern: true,
      maxRetries: 2,
    },
    broken: {
      stepIndex: 4,
      docId: "sparse_vendor_note",
      toolChoiceMode: "auto",
      nullableOptionalFields: false,
      extensibleAmbiguityEnum: false,
      semanticCrossCheck: false,
      retryWithErrorFeedback: false,
      skipAbsentDataRetry: false,
      trackDetectedPattern: false,
      maxRetries: 3,
    },
    reference_fix: {
      stepIndex: 4,
      docId: "sparse_vendor_note",
      toolChoiceMode: "forced_tool",
      nullableOptionalFields: true,
      extensibleAmbiguityEnum: true,
      semanticCrossCheck: true,
      retryWithErrorFeedback: true,
      skipAbsentDataRetry: true,
      trackDetectedPattern: true,
      maxRetries: 2,
    },
  },
};

const sampleGoal: BreakFixGoalSpec = {
  id: "goal-test-schema-retry",
  title: "Harden Structured Extraction Pipeline",
  prompt:
    "Enforce schema extraction, allow nullable absent fields, catch semantic mismatches, and stop futile retries on absent data.",
  successCriteriaSummary: "All extraction and retry invariants pass.",
  checks: [
    {
      code: "TOOL_CHOICE_FORCED",
      description: "Force structured extraction via tool_choice",
      field: "toolChoiceMode",
      expected: "forced_tool",
    },
    {
      code: "NULLABLE_ANTI_FABRICATION",
      description: "Allow null for potentially absent fields",
      field: "nullableOptionalFields",
      expected: true,
    },
    {
      code: "SEMANTIC_RECONCILIATION",
      description: "Extract calculated_total vs stated_total with conflict_detected",
      field: "semanticCrossCheck",
      expected: true,
    },
    {
      code: "STOP_RETRY_ABSENT_DATA",
      description: "Skip retry loop when source data is genuinely absent",
      field: "skipAbsentDataRetry",
      expected: true,
    },
  ],
};

describe("schema-retry-pipeline engine", () => {
  it("passes the deterministic Widget contract dry-run (<=400 tokens)", () => {
    const res = runWidgetContractDryRun(engine, sampleConfig, sampleGoal);
    expect(res.errors).toEqual([]);
    expect(res.passed).toBe(true);
    for (const tokens of Object.values(res.snapshotTokens)) {
      expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }
  });

  it("distinguishes syntax validity from semantic math errors, fabrication, and absent-data retries", () => {
    // 1. Sparse document with non-null required forces fabrication
    const broken = engine.init(sampleConfig, "broken");
    expect(engine.describeConsequence(broken, sampleConfig).status).toBe("syntax_error");

    const fabricated = engine.reduce(
      broken,
      { type: "setSetting", field: "toolChoiceMode", value: "forced_tool" },
      sampleConfig,
    );
    expect(engine.describeConsequence(fabricated, sampleConfig).status).toBe("fabricated_field");

    // 2. Sparse document with nullable ON but skipAbsentDataRetry OFF triggers hallucination retry loop
    const retryHalluc = engine.reduce(
      fabricated,
      { type: "setSetting", field: "nullableOptionalFields", value: true },
      sampleConfig,
    );
    expect(engine.describeConsequence(retryHalluc, sampleConfig).status).toBe(
      "hallucination_retry_loop",
    );

    // 3. Math mismatch doc with semanticCrossCheck OFF passes syntax but misses semantic error
    const onMath = engine.reduce(
      {
        ...engine.init(sampleConfig, "reference_fix"),
        docId: "math_mismatch",
        settings: {
          ...engine.init(sampleConfig, "reference_fix").settings,
          semanticCrossCheck: false,
        },
      },
      { type: "setStep", stepIndex: 4 },
      sampleConfig,
    );
    const mathConsequence = engine.describeConsequence(onMath, sampleConfig);
    expect(mathConsequence.syntaxValid).toBe(true);
    expect(mathConsequence.semanticValid).toBe(false);
    expect(mathConsequence.status).toBe("semantic_mismatch_missed");

    // 4. Ambiguous doc with extensible enum OFF forces inaccurate guess
    const onAmbig = engine.reduce(
      {
        ...engine.init(sampleConfig, "reference_fix"),
        docId: "ambiguous_category",
        settings: {
          ...engine.init(sampleConfig, "reference_fix").settings,
          extensibleAmbiguityEnum: false,
        },
      },
      { type: "setStep", stepIndex: 4 },
      sampleConfig,
    );
    expect(engine.describeConsequence(onAmbig, sampleConfig).status).toBe("enum_forced_guess");

    // 5. Reference fix on math mismatch catches conflict cleanly
    const fixedMath = engine.reduce(
      engine.init(sampleConfig, "reference_fix"),
      { type: "setDoc", docId: "math_mismatch" },
      sampleConfig,
    );
    const fixedConsequence = engine.describeConsequence(fixedMath, sampleConfig);
    expect(fixedConsequence.status).toBe("conflict_flagged");
    expect(fixedConsequence.healthy).toBe(true);
  });

  it("validates all Tutor commands, clamps maxRetries, and keeps snapshot <= 400 tokens", () => {
    const base = engine.init(sampleConfig, "broken");
    const patched = engine.applyTutorCommand(
      base,
      {
        type: "applyConfigPatch",
        patch: {
          toolChoiceMode: "forced_tool",
          nullableOptionalFields: true,
          maxRetries: 2,
        },
      },
      sampleConfig,
    );
    expect(patched.applied).toBe(true);
    expect(patched.nextState.settings.maxRetries).toBe(2);

    const invalidPatch = engine.applyTutorCommand(
      base,
      { type: "applyConfigPatch", patch: { maxRetries: 99 } },
      sampleConfig,
    );
    expect(invalidPatch.applied).toBe(false);
    expect(invalidPatch.nextState).toBe(base);

    const snap = engine.serializeForTutor(patched.nextState, sampleConfig, "lesson");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });
});
