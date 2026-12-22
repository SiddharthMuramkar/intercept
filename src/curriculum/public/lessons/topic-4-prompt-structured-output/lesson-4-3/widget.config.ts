import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-3-schema",
  engineId: "schema-retry-pipeline",
  title: "Schema Retry Pipeline — Syntax vs Semantic & Nullable Fields",
  simplerViewSummary:
    "Switch between clean, sparse, mismatched, and ambiguous invoices to see why forced JSON Schema guarantees shape—not truth—and why absent fields must be nullable.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Starts on sparse vendor note with auto tool_choice.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Unforced auto mode, non-null required PO field, closed enum, no math cross-check.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Forced extraction, nullable optional fields, extensible enum, reconciliation fields.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-3-schema",
    title: "Enforce Safe Structured Extraction Schema",
    prompt:
      "Sparse vendor notes fabricate fake PO numbers and novel surcharges are forced into the wrong enum bucket. Configure forced extraction, allow null for absent fields, add extensible ambiguity enums, and extract reconciliation totals.",
    successCriteriaSummary: "All four Task 4.3 schema invariants pass.",
    checks: [
      {
        code: "TOOL_CHOICE_FORCED",
        description: "Force structured extraction via named tool_choice (CCAR-F v1.2 canon)",
        field: "toolChoiceMode",
        expected: "forced_tool",
      },
      {
        code: "NULLABLE_ANTI_FABRICATION",
        description:
          "Mark potentially absent fields nullable so Claude returns null instead of fabricating",
        field: "nullableOptionalFields",
        expected: true,
      },
      {
        code: "EXTENSIBLE_ENUM",
        description: "Include 'unclear' / 'other' + detail string for ambiguous/novel categories",
        field: "extensibleAmbiguityEnum",
        expected: true,
      },
      {
        code: "SEMANTIC_RECONCILIATION",
        description: "Pair calculated_total with stated_total and conflict_detected",
        field: "semanticCrossCheck",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_source_doc",
      "node_extract",
      "node_schema_gate",
      "node_semantic_check",
      "node_retry_loop",
    ],
    fileIds: ["invoice-schema.json"],
    stepCount: 5,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-3-schema",
    scenarioLabel: "Task 4.3 · Structured Output Schema",
    initialStepIndex: 0,
    initialDocId: "sparse_vendor_note",
    nodes: [
      { id: "node_source_doc", label: "Source Doc" },
      { id: "node_extract", label: "tool_use Extract" },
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
          '  "required": ["vendor", "po_number", "category", "stated_total", "calculated_total", "conflict_detected"],',
          '  "properties": {',
          '    "po_number": { "type": ["string", "null"] },',
          '    "category": { "enum": ["freight", "storage", "unclear", "other"] },',
          '    "category_detail": { "type": ["string", "null"] }',
          "  }",
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_source_doc",
        title: "Inspect source presence",
        summary: "Identify which fields are explicitly stated vs genuinely absent.",
      },
      {
        stepIndex: 1,
        nodeId: "node_extract",
        title: "Force structured extraction",
        summary: "Enforce schema emission via tool_choice instead of leaving prose optional.",
      },
      {
        stepIndex: 2,
        nodeId: "node_schema_gate",
        title: "Validate JSON syntax",
        summary: "Schema guarantees valid structure only — it cannot verify arithmetic truth.",
      },
      {
        stepIndex: 3,
        nodeId: "node_semantic_check",
        title: "Check semantic accuracy",
        summary:
          "Reconcile calculated_total against stated_total and honor nullable/enum escape hatches.",
      },
      {
        stepIndex: 4,
        nodeId: "node_retry_loop",
        title: "Emit verified payload",
        summary: "Return null for absent fields and flag semantic mismatches downstream.",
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
        retryWithErrorFeedback: true,
        skipAbsentDataRetry: true,
        trackDetectedPattern: false,
        maxRetries: 2,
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
  },
};
