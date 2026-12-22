import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-6-6-s6-extraction-pipeline",
  engineId: "schema-retry-pipeline",
  title: "Scenario 6 — Structured Data Extraction & Semantic Reconciliation Lab",
  simplerViewSummary:
    "Test every Scenario 6 failure mode side by side: unstructured prose vs forced schema, non-null fabrication on absent PO numbers, rigid enums vs 'other'+detail, semantic line-item math reconciliation, bounded feedback retries, and detected_pattern analytics.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description:
        "Starts on the invoice reconciliation mismatch with safe nullable, extensible enum, and feedback-retry defaults.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Uses tool_choice: auto prose, non-null required absent fields, rigid enums, no math reconciliation, blind retries, absent-data retry loops, and zero detected_pattern tracking.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Forces structured schema, keeps absent fields nullable, adds 'other'+detail enum, reconciles calculated_total vs stated_total, retries with error context only on fixable faults, and logs detected_pattern.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-6-6-s6-extraction-pipeline",
    title: "Harden the Production Structured Extraction Pipeline (Zero-Sample Synthesis)",
    prompt:
      "A high-volume accounts-payable extraction pipeline lets free-form prose slip past validation, fabricates missing PO numbers, forces unfamiliar surcharges into wrong enum labels, misses line-item math mismatches, loops blindly on absent source data, and drops pattern telemetry. Repair all seven invariants.",
    successCriteriaSummary:
      "Forced schema extraction, nullable optional fields, extensible ambiguity enum, semantic total reconciliation, error-feedback retries, absent-data stop condition, and detected_pattern logging are all enabled.",
    checks: [
      {
        code: "FORCED_SCHEMA_TOOL",
        description: "Force structured extraction instead of free-form auto prose",
        field: "toolChoiceMode",
        expected: "forced_tool",
      },
      {
        code: "NULLABLE_ANTI_FABRICATION",
        description: "Mark potentially absent source fields nullable/optional",
        field: "nullableOptionalFields",
        expected: true,
      },
      {
        code: "EXTENSIBLE_AMBIGUITY_ENUM",
        description: 'Include "other" + detail string for unexpected document categories',
        field: "extensibleAmbiguityEnum",
        expected: true,
      },
      {
        code: "SEMANTIC_RECONCILIATION",
        description: "Extract calculated_total vs stated_total with conflict_detected",
        field: "semanticCrossCheck",
        expected: true,
      },
      {
        code: "ERROR_FEEDBACK_RETRY",
        description: "Send source doc, failed output, and validation errors on retry",
        field: "retryWithErrorFeedback",
        expected: true,
      },
      {
        code: "STOP_RETRY_ABSENT_DATA",
        description: "Stop retrying immediately when data is genuinely absent from source",
        field: "skipAbsentDataRetry",
        expected: true,
      },
      {
        code: "DETECTED_PATTERN_TRACKING",
        description: "Emit detected_pattern metadata for dismissal-pattern feedback loops",
        field: "trackDetectedPattern",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_ingest",
      "node_extract",
      "node_syntax_gate",
      "node_semantic_gate",
      "node_retry_and_audit",
    ],
    fileIds: ["extract-pipeline.ts"],
    stepCount: 5,
  },
  engineConfig: {
    widgetId: "widget-lesson-6-6-s6-extraction-pipeline",
    scenarioLabel: "Scenario 6 · Structured Data Extraction",
    initialStepIndex: 0,
    initialDocId: "math_mismatch",
    nodes: [
      { id: "node_ingest", label: "Source & Batch" },
      { id: "node_extract", label: "tool_use Schema" },
      { id: "node_syntax_gate", label: "Syntax Check" },
      { id: "node_semantic_gate", label: "Semantic Audit" },
      { id: "node_retry_and_audit", label: "Retry / Human Sample" },
    ],
    files: [
      {
        fileId: "extract-pipeline.ts",
        filename: "extract-pipeline.ts",
        language: "typescript",
        lines: [
          "if (isAbsentInSource(field)) return { value: null, retry: false };",
          "const conflict = extracted.calculated_total !== extracted.stated_total;",
          "if (retryableFormatOrMathError && attempts < maxRetries) {",
          "  return retryWithXmlContext(sourceDoc, failedJson, validationErrors);",
          "}",
          "routeForAudit({ docType, fieldConfidence, detectedPattern, sourceExcerpt });",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_ingest",
        title: "Route Sync vs Message Batches",
        summary: "Tag every async record with custom_id and keep source excerpts attached.",
      },
      {
        stepIndex: 1,
        nodeId: "node_extract",
        title: "Enforce Nullable Schema & Extensible Enums",
        summary: "Prevent fabricated PO values and forced category misclassifications.",
      },
      {
        stepIndex: 2,
        nodeId: "node_syntax_gate",
        title: "Validate JSON Syntax",
        summary: "Syntax validity proves shape compliance—never factual or arithmetic correctness.",
      },
      {
        stepIndex: 3,
        nodeId: "node_semantic_gate",
        title: "Reconcile Cross-Field Semantics",
        summary: "Compare calculated_total vs stated_total and surface conflict_detected.",
      },
      {
        stepIndex: 4,
        nodeId: "node_retry_and_audit",
        title: "Targeted Retry & Stratified Audit Routing",
        summary: "Retry fixable errors with full context; stop on absent data; sample by doc type.",
      },
    ],
    documents: [
      {
        id: "math_mismatch",
        label: "Invoice Math Mismatch",
        excerpt:
          "Vendor: Cascade Freight. Line items: $310 + $190 ($500). Stated total: $540. PO: PO-7741.",
        absentFields: [],
        hasMathMismatch: true,
        hasAmbiguousCategory: false,
      },
      {
        id: "sparse_vendor_note",
        label: "Sparse Receipt (Missing PO)",
        excerpt:
          "Vendor: Harbor Press. Line items: $85 + $40. Stated total: $125. (No PO printed on receipt.)",
        absentFields: ["po_number"],
        hasMathMismatch: false,
        hasAmbiguousCategory: false,
      },
      {
        id: "ambiguous_surcharge",
        label: "Unusual Cold-Chain Fee",
        excerpt:
          "Vendor: Alpine Cold. PO: PO-9910. Items: $400 + $65 dry-ice emergency levy. Total: $465.",
        absentFields: [],
        hasMathMismatch: false,
        hasAmbiguousCategory: true,
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        docId: "math_mismatch",
        toolChoiceMode: "forced_tool",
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
        docId: "math_mismatch",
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
  },
};
