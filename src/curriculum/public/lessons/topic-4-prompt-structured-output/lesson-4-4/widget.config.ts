import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-4-retry",
  engineId: "schema-retry-pipeline",
  title: "Schema Retry Pipeline — Error Feedback & Absent-Data Limits",
  simplerViewSummary:
    "Watch when a validation retry helps (fixable math or format errors) versus when retrying makes things worse (missing source data).",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Starts on the arithmetic mismatch document with safe defaults.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Blind retries without error feedback, retries on genuinely absent data, no reconciliation totals, no detected_pattern tracking.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Targeted error-feedback retry, stops on absent fields, extracts calculated_total + conflict_detected, logs detected_pattern.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-4-retry",
    title: "Repair Validation & Retry Feedback Loop",
    prompt:
      "Blind retries keep reproducing arithmetic errors, loop wastefully on missing PO numbers, and discard dismissal-pattern telemetry. Enable semantic cross-checks, error-feedback retries, absent-data stop limits, and detected_pattern tracking.",
    successCriteriaSummary: "All four Task 4.4 validation and retry checks pass.",
    checks: [
      {
        code: "ERROR_FEEDBACK_RETRY",
        description: "Include source doc, failed JSON, and validation errors on retry",
        field: "retryWithErrorFeedback",
        expected: true,
      },
      {
        code: "STOP_RETRY_ABSENT_DATA",
        description: "Stop retrying when source data is genuinely absent (return null)",
        field: "skipAbsentDataRetry",
        expected: true,
      },
      {
        code: "SEMANTIC_RECONCILIATION",
        description: "Extract calculated_total vs stated_total plus conflict_detected",
        field: "semanticCrossCheck",
        expected: true,
      },
      {
        code: "DETECTED_PATTERN_TRACKING",
        description: "Record detected_pattern metadata for false-positive dismissal analytics",
        field: "trackDetectedPattern",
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
    fileIds: ["retry-feedback.ts"],
    stepCount: 5,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-4-retry",
    scenarioLabel: "Task 4.4 · Retry & Feedback Loops",
    initialStepIndex: 0,
    initialDocId: "math_mismatch",
    nodes: [
      { id: "node_source_doc", label: "Source Doc" },
      { id: "node_extract", label: "Extract" },
      { id: "node_schema_gate", label: "Syntax Gate" },
      { id: "node_semantic_check", label: "Reconcile Totals" },
      { id: "node_retry_loop", label: "Feedback Retry" },
    ],
    files: [
      {
        fileId: "retry-feedback.ts",
        filename: "retry-feedback.ts",
        language: "typescript",
        lines: [
          "if (missingFromSource(err)) return null;",
          "const retryPrompt = [",
          "  '<source>' + sourceDoc + '</source>',",
          "  '<previous_output>' + failedJson + '</previous_output>',",
          "  '<validation_errors>' + errors.join('\\n') + '</validation_errors>',",
          "].join('\\n');",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_source_doc",
        title: "Read source document",
        summary: "Preserve the exact original document for targeted feedback retries.",
      },
      {
        stepIndex: 1,
        nodeId: "node_extract",
        title: "Run initial extraction",
        summary: "Emit structured JSON plus detected_pattern metadata.",
      },
      {
        stepIndex: 2,
        nodeId: "node_schema_gate",
        title: "Check syntax",
        summary: "Confirm valid JSON before running semantic business rules.",
      },
      {
        stepIndex: 3,
        nodeId: "node_semantic_check",
        title: "Reconcile calculated vs stated totals",
        summary: "Detect line-item sums that disagree with stated_total via conflict_detected.",
      },
      {
        stepIndex: 4,
        nodeId: "node_retry_loop",
        title: "Apply bounded feedback retry",
        summary: "Retry with full error context only on fixable errors; stop on absent data.",
      },
    ],
    documents: [
      {
        id: "math_mismatch",
        label: "Math Mismatch",
        excerpt: "Vendor: Metro Rail. Items: $200 + $220 ($420). Stated total: $450.",
        absentFields: [],
        hasMathMismatch: true,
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
        id: "clean_invoice",
        label: "Clean Invoice",
        excerpt: "Vendor: Northstar. PO: PO-8812. Items: $200 + $220. Total: $420.",
        absentFields: [],
        hasMathMismatch: false,
        hasAmbiguousCategory: false,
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
        docId: "math_mismatch",
        toolChoiceMode: "forced_tool",
        nullableOptionalFields: true,
        extensibleAmbiguityEnum: true,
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
