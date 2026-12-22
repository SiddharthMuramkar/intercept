import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-2-fewshot",
  engineId: "prompt-output-comparator",
  title: "Prompt Output Comparator — Targeted Few-Shot Examples",
  simplerViewSummary:
    "Watch how 2–4 diverse XML <example> blocks lock output structure, teach ambiguous distinctions, and eliminate blank fields across varied document layouts.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Zero-shot prose-only instructions with format drift and missed edge cases.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: "No examples for ambiguity, formatting, or varied document layouts.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Targeted 3-example block covering ambiguity, exact schema keys, and varied layouts.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-2-fewshot",
    title: "Stabilize Extraction & Review With Targeted Examples",
    prompt:
      "Prose instructions alone produce inconsistent output keys, misclassify subtle bugs, and leave fields blank on scanned email invoices. Add targeted ambiguous-case examples, consistent structured output examples, and varied document layouts.",
    successCriteriaSummary: "All three few-shot levers enabled and 3/3 golden cases passing.",
    checks: [
      {
        code: "AMBIGUOUS_EXAMPLES",
        description: "Include 2–4 examples demonstrating ambiguous-case judgment",
        field: "ambiguousExamples",
        expected: true,
      },
      {
        code: "STRUCTURED_FORMAT_EXAMPLES",
        description:
          "Demonstrate identical output fields (location, issue, severity, suggested_fix)",
        field: "consistentFormatExamples",
        expected: true,
      },
      {
        code: "VARIED_LAYOUT_EXAMPLES",
        description: "Cover varied source layouts (PDF table, plain email, multi-column note)",
        field: "variedLayoutExamples",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_ambiguity_ex", "node_format_ex", "node_layout_ex", "node_eval_matrix"],
    fileIds: ["few-shot-examples.xml"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-2-fewshot",
    scenarioLabel: "Task 4.2 · Few-Shot Consistency",
    initialStepIndex: 0,
    baselineLabel: "Prompt A — Zero-Shot",
    candidateLabel: "Prompt B — 3 Targeted Examples",
    baselinePrompt:
      "Extract findings and invoice fields consistently.\nDistinguish real bugs from intentional fallbacks.\nReturn location, issue, severity, and suggested_fix.",
    candidatePrompt:
      '<examples>\n  <example id="1" focus="ambiguous_bug">\n    Intentional retry backoff -> SKIP; swallowed DB error -> REPORT.\n  </example>\n  <example id="2" focus="format">\n    {"location":"api.ts:42","issue":"...","severity":"major","suggested_fix":"..."}\n  </example>\n  <example id="3" focus="varied_layout">\n    Plain-text email thread vs tabular invoice -> normalized identical keys.\n  </example>\n</examples>',
    toggles: [
      {
        field: "ambiguousExamples",
        label: "2–4 ambiguous-case examples",
        description: "Shows why one borderline snippet is a bug while a lookalike is safe.",
        healthy: true,
        targetNodeId: "node_ambiguity_ex",
        invariantCode: "AMBIGUOUS_EXAMPLES",
        invariantMessage: "Zero examples model borderline bug vs safe distinctions",
        promptSnippetAdded:
          '<example focus="ambiguous">intentional retry vs swallowed error</example>',
      },
      {
        field: "consistentFormatExamples",
        label: "Exact structured output examples",
        description: "Models identical keys (location, issue, severity, suggested_fix) every time.",
        healthy: true,
        targetNodeId: "node_format_ex",
        invariantCode: "STRUCTURED_FORMAT_EXAMPLES",
        invariantMessage: "Output format drifts without concrete matching examples",
        promptSnippetAdded:
          '<example focus="format">location, issue, severity, suggested_fix</example>',
      },
      {
        field: "variedLayoutExamples",
        label: "Varied document layout examples",
        description: "Demonstrates mapping prose emails, CSV notes, and PDF tables cleanly.",
        healthy: true,
        targetNodeId: "node_layout_ex",
        invariantCode: "VARIED_LAYOUT_EXAMPLES",
        invariantMessage: "Single-layout prompt drops fields on unfamiliar formats",
        promptSnippetAdded: '<example focus="layout">email + invoice table + memo</example>',
      },
    ],
    evalCases: [
      {
        id: "case-borderline-fallback",
        label: "Intentional fallback vs swallowed error",
        category: "edge_case",
        inputSummary: "Catch block returns cached catalog on timeout vs empty string silently.",
        baselineVerdict: "false_positive",
        baselineNote: "Flagged safe cache fallback while missing silent null return.",
        fixedNote: "Distinguished accurately after seeing paired contrast example.",
        requiredFields: ["ambiguousExamples"],
      },
      {
        id: "case-key-drift",
        label: "Consistent finding fields",
        category: "format_variation",
        inputSummary: "Finding emission across 10 different PR snippets.",
        baselineVerdict: "format_drift",
        baselineNote: "Alternated between file/line prose and fix/patch keys.",
        fixedNote: "Emitted location, issue, severity, suggested_fix consistently.",
        requiredFields: ["consistentFormatExamples"],
      },
      {
        id: "case-email-invoice",
        label: "Unstructured email invoice",
        category: "format_variation",
        inputSummary: "Totals buried inside reply prose instead of a neat table.",
        baselineVerdict: "missed_bug",
        baselineNote: "Left line_items empty or fabricated placeholder rows.",
        fixedNote: "Generalized cleanly from diverse layout examples.",
        requiredFields: ["variedLayoutExamples"],
      },
    ],
    nodes: [
      { id: "node_ambiguity_ex", label: "Ambiguous Examples", role: "Reasoning" },
      { id: "node_format_ex", label: "Format Examples", role: "Structure" },
      { id: "node_layout_ex", label: "Layout Variety", role: "Generalize" },
      { id: "node_eval_matrix", label: "Eval Matrix", role: "Verify" },
    ],
    files: [
      {
        fileId: "few-shot-examples.xml",
        filename: "few-shot-examples.xml",
        language: "xml",
        lines: [
          "<examples>",
          '  <example type="ambiguous">Pair safe fallback vs swallowed error</example>',
          '  <example type="format">location, issue, severity, suggested_fix</example>',
          '  <example type="layout">Normalize table, email prose, and memo</example>',
          "</examples>",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_ambiguity_ex",
        title: "Add ambiguous-case contrasts",
        summary: "Show 2–4 borderline examples explaining why one case passes and another fails.",
        focusCaseId: "case-borderline-fallback",
      },
      {
        stepIndex: 1,
        nodeId: "node_format_ex",
        title: "Demonstrate identical output shape",
        summary: "Keep every example's keys identical to lock downstream parsing.",
        focusCaseId: "case-key-drift",
      },
      {
        stepIndex: 2,
        nodeId: "node_layout_ex",
        title: "Diversify input formats",
        summary: "Include varied document structures so extraction does not overfit one template.",
        focusCaseId: "case-email-invoice",
      },
      {
        stepIndex: 3,
        nodeId: "node_eval_matrix",
        title: "Confirm consistency gains",
        summary: "Verify all 3 eval cases pass without regressions.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          ambiguousExamples: false,
          consistentFormatExamples: false,
          variedLayoutExamples: false,
        },
      },
      broken: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          ambiguousExamples: false,
          consistentFormatExamples: false,
          variedLayoutExamples: false,
        },
      },
      reference_fix: {
        stepIndex: 3,
        diffStyle: "split",
        toggles: {
          ambiguousExamples: true,
          consistentFormatExamples: true,
          variedLayoutExamples: true,
        },
      },
    },
  },
};
