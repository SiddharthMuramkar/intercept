import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-6-review",
  engineId: "prompt-output-comparator",
  title: "Prompt Output Comparator — Multi-Instance & Multi-Pass Review",
  simplerViewSummary:
    "Compare anchored same-session self-review inside one giant PR prompt against a fresh independent reviewer using per-file passes, a cross-file integration pass, and calibrated verification.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Same-session single-pass self-review over a large multi-file PR.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: "Anchored author session, single monolithic pass, no verification routing.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Fresh independent reviewer, per-file + cross-file passes, calibrated confidence verification.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-6-review",
    title: "Break Anchoring & Attention Dilution in PR Reviews",
    prompt:
      "The single-session PR reviewer excuses its own buggy code, misses cross-file contract drift on 22-file PRs, and posts unverified speculation at full priority. Enable an independent fresh reviewer, split local and cross-file passes, and add calibrated verification routing.",
    successCriteriaSummary:
      "All three multi-pass review invariants enabled and 3/3 eval cases pass.",
    checks: [
      {
        code: "FRESH_REVIEWER",
        description:
          "Launch an independent fresh Claude instance instead of same-session self-review",
        field: "freshReviewerInstance",
        expected: true,
      },
      {
        code: "LOCAL_PLUS_CROSS_FILE",
        description: "Combine focused per-file passes with a separate cross-file integration pass",
        field: "multiPassSplit",
        expected: true,
      },
      {
        code: "VERIFICATION_CONFIDENCE_PASS",
        description: "Run a verification pass producing calibrated per-finding confidence routing",
        field: "verificationPass",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_fresh_instance",
      "node_per_file_pass",
      "node_cross_file_pass",
      "node_verify_route",
    ],
    fileIds: ["review-pipeline.md"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-6-review",
    scenarioLabel: "Task 4.6 · Multi-Pass Review Architecture",
    initialStepIndex: 0,
    baselineLabel: "Strategy A — Same-Session Single Pass",
    candidateLabel: "Strategy B — Fresh Multi-Pass + Verify",
    baselinePrompt:
      "In the same session that generated the PR:\nDump all 22 changed files into one large prompt.\nAsk Claude to review its own code and post all findings directly.",
    candidatePrompt:
      "<pass_1_local>Fresh reviewer instance per changed file (local invariants & bugs).</pass_1_local>\n<pass_2_integration>Separate cross-file pass checking interface contracts & data flow.</pass_2_integration>\n<pass_3_verify>Confirm each candidate finding with evidence + calibrated confidence score for routing.</pass_3_verify>",
    toggles: [
      {
        field: "freshReviewerInstance",
        label: "Independent fresh reviewer instance",
        description:
          "Drops generator reasoning history so review is not anchored to prior choices.",
        healthy: true,
        targetNodeId: "node_fresh_instance",
        invariantCode: "FRESH_REVIEWER",
        invariantMessage: "Same-session self-review remains anchored to prior assumptions",
        promptSnippetAdded:
          "<pass_1_local>Spawn fresh reviewer without author transcript.</pass_1_local>",
      },
      {
        field: "multiPassSplit",
        label: "Per-file + cross-file split passes",
        description: "Replaces one diluted 22-file dump with focused local and integration passes.",
        healthy: true,
        targetNodeId: "node_cross_file_pass",
        invariantCode: "LOCAL_PLUS_CROSS_FILE",
        invariantMessage: "Single giant PR prompt suffers attention dilution",
        promptSnippetAdded:
          "<pass_2_integration>Dedicated cross-file contract check.</pass_2_integration>",
      },
      {
        field: "verificationPass",
        label: "Verification pass + confidence routing",
        description: "Scores each candidate finding for calibrated auto-comment vs human review.",
        healthy: true,
        targetNodeId: "node_verify_route",
        invariantCode: "VERIFICATION_CONFIDENCE_PASS",
        invariantMessage: "Unverified candidate findings post at full priority",
        promptSnippetAdded:
          "<pass_3_verify>Emit evidence + calibrated confidence per finding.</pass_3_verify>",
      },
    ],
    evalCases: [
      {
        id: "case-self-justification",
        label: "Author-session blind spot",
        category: "edge_case",
        inputSummary: "Subtle race condition in auth code written by the same session.",
        baselineVerdict: "missed_bug",
        baselineNote: "Self-review defended its original reasoning and stamped PASS.",
        fixedNote: "Fresh reviewer spotted the unguarded state race immediately.",
        requiredFields: ["freshReviewerInstance"],
      },
      {
        id: "case-cross-file-drift",
        label: "22-file API contract mismatch",
        category: "cross_file",
        inputSummary: "Producer renamed field in file 3; consumer still reads old key in file 19.",
        baselineVerdict: "missed_bug",
        baselineNote: "Attention dilution missed mismatch across distant diffs.",
        fixedNote: "Cross-file integration pass flagged mismatch consistently.",
        requiredFields: ["multiPassSplit"],
      },
      {
        id: "case-unverified-nit",
        label: "Speculative finding routing",
        category: "noisy_fp",
        inputSummary: "Candidate bug already guarded by caller middleware.",
        baselineVerdict: "false_positive",
        baselineNote: "Posted directly as a blocking PR comment.",
        fixedNote: "Verification pass checked caller guard and downgraded/suppressed finding.",
        requiredFields: ["verificationPass"],
      },
    ],
    nodes: [
      { id: "node_fresh_instance", label: "Fresh Instance", role: "Unbiased" },
      { id: "node_per_file_pass", label: "Per-File Pass", role: "Local" },
      { id: "node_cross_file_pass", label: "Cross-File Pass", role: "Integrate" },
      { id: "node_verify_route", label: "Verify & Route", role: "Calibrate" },
    ],
    files: [
      {
        fileId: "review-pipeline.md",
        filename: "review-pipeline.md",
        language: "markdown",
        lines: [
          "1. Launch fresh reviewer instance (no generator reasoning history).",
          "2. Run focused per-file local passes for single-file invariants.",
          "3. Run dedicated cross-file integration pass for API/data-flow drift.",
          "4. Run verification pass assigning calibrated per-finding confidence.",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_fresh_instance",
        title: "Eliminate self-review anchoring",
        summary: "Spawn a fresh context with only the diff and explicit review criteria.",
        focusCaseId: "case-self-justification",
      },
      {
        stepIndex: 1,
        nodeId: "node_per_file_pass",
        title: "Run focused per-file passes",
        summary: "Keep each local review sharp without dumping 22 files into one prompt.",
      },
      {
        stepIndex: 2,
        nodeId: "node_cross_file_pass",
        title: "Run cross-file integration pass",
        summary: "Check contracts, imports, and state flow across changed modules.",
        focusCaseId: "case-cross-file-drift",
      },
      {
        stepIndex: 3,
        nodeId: "node_verify_route",
        title: "Verify and calibrate findings",
        summary: "Confirm candidate findings against callers and route by confidence.",
        focusCaseId: "case-unverified-nit",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          freshReviewerInstance: false,
          multiPassSplit: false,
          verificationPass: false,
        },
      },
      broken: {
        stepIndex: 0,
        diffStyle: "split",
        toggles: {
          freshReviewerInstance: false,
          multiPassSplit: false,
          verificationPass: false,
        },
      },
      reference_fix: {
        stepIndex: 3,
        diffStyle: "split",
        toggles: {
          freshReviewerInstance: true,
          multiPassSplit: true,
          verificationPass: true,
        },
      },
    },
  },
};
