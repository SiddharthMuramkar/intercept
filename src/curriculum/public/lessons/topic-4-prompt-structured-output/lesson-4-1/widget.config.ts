import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-1-precision",
  engineId: "prompt-output-comparator",
  title: "Prompt Output Comparator — Explicit Report/Skip Criteria",
  simplerViewSummary:
    "Compare a vague 'be conservative' code-review prompt against explicit report-vs-skip rules, temporarily disabled noisy categories, and code-anchored severity examples.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Baseline vague prompt with uncalibrated false positives.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Vague conservatism instructions, noisy style category active, unanchored severities.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Explicit XML report/skip rules, noisy category muted for tuning, code-anchored tiers.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-1-precision",
    title: "Cut False Positives Without Missing Real Bugs",
    prompt:
      "The automated PR reviewer floods developers with naming nits and inconsistent severities. Turn on explicit report-vs-skip criteria, temporarily disable the noisy comment-style category, and anchor severity tiers with code examples.",
    successCriteriaSummary:
      "All three precision levers are enabled and 4/4 golden PR eval cases pass with zero false positives.",
    checks: [
      {
        code: "EXPLICIT_CRITERIA",
        description: "Replace vague conservatism prompts with categorical report-vs-skip rules",
        field: "explicitCriteria",
        expected: true,
      },
      {
        code: "NOISY_CATEGORY_TRIAGE",
        description: "Temporarily disable high-false-positive categories while tuning rules",
        field: "disableNoisyCategories",
        expected: true,
      },
      {
        code: "SEVERITY_ANCHORS",
        description: "Anchor Critical/Major/Minor severities with concrete code examples",
        field: "codeAnchoredSeverity",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_criteria_rules",
      "node_category_filter",
      "node_severity_matrix",
      "node_eval_matrix",
    ],
    fileIds: ["review-policy.xml"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-1-precision",
    scenarioLabel: "Task 4.1 · Automated PR Review",
    initialStepIndex: 0,
    baselineLabel: "Prompt A — Vague",
    candidateLabel: "Prompt B — Explicit",
    baselinePrompt:
      "Review pull requests carefully.\nBe conservative and only report high-confidence findings.\nCheck that comments are accurate and flag bad severity issues.",
    candidatePrompt:
      "<report_criteria>\nFlag defects that can cause runtime crashes, data loss, or security bugs.\nFlag doc comments only when stated behavior contradicts executable code.\n</report_criteria>\n<skip_criteria>\nSkip local variable naming, formatting preferences, and speculative refactors.\n</skip_criteria>\n<active_categories>\nlogic_bugs, security, resource_leaks (comment_style temporarily disabled for tuning)\n</active_categories>\n<severity_examples>\nCritical: unguarded null dereference on checkout path.\nMajor: missing transaction rollback on partial write.\n</severity_examples>",
    toggles: [
      {
        field: "explicitCriteria",
        label: "Explicit report-vs-skip rules",
        description: "Replaces 'be conservative' with binary categorical criteria inside XML tags.",
        healthy: true,
        targetNodeId: "node_criteria_rules",
        invariantCode: "EXPLICIT_CRITERIA",
        invariantMessage: "Prompt relies on vague conservatism wording",
        promptSnippetAdded:
          "<skip_criteria>Skip naming nits and style preferences.</skip_criteria>",
      },
      {
        field: "disableNoisyCategories",
        label: "Disable noisy comment-style category",
        description:
          "Mutes high-false-positive categories during tuning so devs trust real alerts.",
        healthy: true,
        targetNodeId: "node_category_filter",
        invariantCode: "NOISY_CATEGORY_TRIAGE",
        invariantMessage: "Noisy comment-style category erodes trust in valid findings",
        promptSnippetAdded:
          "<active_categories>comment_style disabled while tuning</active_categories>",
      },
      {
        field: "codeAnchoredSeverity",
        label: "Code-anchored severity definitions",
        description: "Pairs Critical/Major definitions with concrete code examples.",
        healthy: true,
        targetNodeId: "node_severity_matrix",
        invariantCode: "SEVERITY_ANCHORS",
        invariantMessage: "Severity tiers lack concrete code anchors",
        promptSnippetAdded:
          "<severity_examples>Critical: unguarded null dereference</severity_examples>",
      },
    ],
    evalCases: [
      {
        id: "case-loop-var",
        label: "Local counter named idx",
        category: "noisy_fp",
        inputSummary: "4-line loop counter in helper module.",
        baselineVerdict: "false_positive",
        baselineNote: "Flagged despite 'be conservative' wording.",
        fixedNote: "Skipped deterministically under <skip_criteria>.",
        requiredFields: ["explicitCriteria"],
      },
      {
        id: "case-doc-tone",
        label: "Stylistic JSDoc phrasing",
        category: "noisy_fp",
        inputSummary: "Accurate comment using passive voice.",
        baselineVerdict: "false_positive",
        baselineNote: "Noisy category triggered a nit developers muted.",
        fixedNote: "Suppressed while comment_style rules are tuned offline.",
        requiredFields: ["disableNoisyCategories"],
      },
      {
        id: "case-null-deref",
        label: "Unguarded coupon.code read",
        category: "true_positive",
        inputSummary: "Dereferences nullable coupon object on checkout.",
        baselineVerdict: "fail",
        baselineNote: "Severity oscillated between Minor and Critical.",
        fixedNote: "Consistently classified Critical via concrete anchor.",
        requiredFields: ["codeAnchoredSeverity"],
      },
      {
        id: "case-contradicted-comment",
        label: "Comment claims idempotent, mutates row",
        category: "true_positive",
        inputSummary: "Docstring promises read-only check but inserts audit row.",
        baselineVerdict: "missed_bug",
        baselineNote: "Lost in noisy comment-style output.",
        fixedNote: "Flagged clearly under contradicted-behavior rule.",
        requiredFields: ["explicitCriteria", "disableNoisyCategories"],
      },
    ],
    nodes: [
      { id: "node_criteria_rules", label: "Report / Skip Rules", role: "Criteria" },
      { id: "node_category_filter", label: "Category Gate", role: "Triage" },
      { id: "node_severity_matrix", label: "Severity Anchors", role: "Tiers" },
      { id: "node_eval_matrix", label: "Eval Matrix", role: "Verify" },
    ],
    files: [
      {
        fileId: "review-policy.xml",
        filename: "review-policy.xml",
        language: "xml",
        lines: [
          "<report_criteria>",
          "  Flag runtime defects and comments contradicting actual code.",
          "</report_criteria>",
          "<skip_criteria>",
          "  Skip local naming, formatting, and speculative refactors.",
          "</skip_criteria>",
          "<severity_examples>",
          "  Critical: unguarded null dereference on checkout path.",
          "</severity_examples>",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_criteria_rules",
        title: "Replace vague phrasing",
        summary: "Swap 'only report high-confidence findings' for binary report vs skip rules.",
        focusCaseId: "case-loop-var",
      },
      {
        stepIndex: 1,
        nodeId: "node_category_filter",
        title: "Mute noisy category",
        summary:
          "Temporarily disable comment_style while tuning so developers keep trusting real bug alerts.",
        focusCaseId: "case-doc-tone",
      },
      {
        stepIndex: 2,
        nodeId: "node_severity_matrix",
        title: "Anchor severity tiers",
        summary:
          "Tie Critical and Major labels to concrete code patterns instead of abstract adjectives.",
        focusCaseId: "case-null-deref",
      },
      {
        stepIndex: 3,
        nodeId: "node_eval_matrix",
        title: "Verify precision across eval cases",
        summary: "Confirm false positives drop to zero without losing contradicted-behavior bugs.",
        focusCaseId: "case-contradicted-comment",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          explicitCriteria: false,
          disableNoisyCategories: false,
          codeAnchoredSeverity: false,
        },
      },
      broken: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          explicitCriteria: false,
          disableNoisyCategories: false,
          codeAnchoredSeverity: false,
        },
      },
      reference_fix: {
        stepIndex: 3,
        diffStyle: "split",
        toggles: {
          explicitCriteria: true,
          disableNoisyCategories: true,
          codeAnchoredSeverity: true,
        },
      },
    },
  },
};
