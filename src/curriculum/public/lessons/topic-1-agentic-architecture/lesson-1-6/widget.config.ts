import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-6-decomposition",
  engineId: "orchestration-graph-lab",
  title: "Orchestration Graph Lab — Multi-Pass Decomposition DAG",
  simplerViewSummary:
    "Compare dumping a 30-file pull request into one giant prompt against running focused per-file passes followed by one cross-file integration pass.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Clean per-file + cross-file review pipeline starting at intake.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Crams all files into one monolithic prompt pass with narrow overlapping scopes.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Runs focused per-file passes into a dedicated cross-file integration pass with disjoint partitions.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-6-decomposition",
    title: "Repair the Code Review Decomposition Strategy",
    prompt:
      "A 30-file pull request review contradicts itself and misses subtle cross-file interface breaks when run in a single prompt pass. Switch to per-file plus cross-file passes with non-overlapping partitions.",
    successCriteriaSummary:
      "Decomposition uses chained/adaptive per-file plus cross-file passes with non-overlapping file ownership.",
    checks: [
      {
        code: "DECOMPOSITION_STRATEGY",
        description: "Split large work into per-file passes + cross-file pass (or adaptive chain)",
        field: "decompositionStrategy",
        expected: "adaptive_or_chained",
      },
      {
        code: "BREADTH_PARTITIONING",
        description: "Assign non-overlapping file partitions to each local pass",
        field: "breadthPartitioning",
        expected: "non_overlapping",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_intake", "node_file_pass_a", "node_file_pass_b", "node_cross_file_pass"],
    fileIds: ["review-pipeline.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-6-decomposition",
    scenarioMode: "decomposition-patterns",
    scenarioLabel: "Multi-File PR Review Decomposition Pipeline",
    rankdir: "TB",
    initialStepIndex: 0,
    activeSettingFields: ["decompositionStrategy", "breadthPartitioning"],
    activeInvariantFields: ["decompositionStrategy", "breadthPartitioning"],
    nodes: [
      {
        id: "node_intake",
        label: "Diff Partitioner",
        role: "coordinator",
        summary: "Splits a large PR into disjoint file-level review units.",
        contextScope: "Changed file list & dependency edges",
        tools: ["git_diff"],
      },
      {
        id: "node_file_pass_a",
        label: "Local Pass: Billing Files",
        role: "pipeline_stage",
        summary: "Inspects line-level logic, nulls, and invariants per file.",
        contextScope: "Single file slice + local tests",
        tools: ["Read"],
      },
      {
        id: "node_file_pass_b",
        label: "Local Pass: Auth Files",
        role: "pipeline_stage",
        summary: "Checks boundary guards and error handling per file.",
        contextScope: "Single file slice + local tests",
        tools: ["Read"],
      },
      {
        id: "node_cross_file_pass",
        label: "Cross-File Integration Pass",
        role: "synthesizer",
        summary: "Checks contract drift, shared types, and callers across all local reports.",
        contextScope: "All local findings + exported signatures",
        tools: ["Grep"],
      },
    ],
    edges: [
      {
        id: "edge_intake_a",
        source: "node_intake",
        target: "node_file_pass_a",
        label: "Billing slice",
        kind: "chain",
      },
      {
        id: "edge_intake_b",
        source: "node_intake",
        target: "node_file_pass_b",
        label: "Auth slice",
        kind: "chain",
      },
      {
        id: "edge_a_cross",
        source: "node_file_pass_a",
        target: "node_cross_file_pass",
        label: "Local findings",
        kind: "explicit_handoff",
      },
      {
        id: "edge_b_cross",
        source: "node_file_pass_b",
        target: "node_cross_file_pass",
        label: "Local findings",
        kind: "explicit_handoff",
      },
    ],
    files: [
      {
        fileId: "review-pipeline.ts",
        filename: "review-pipeline.ts",
        language: "typescript",
        lines: [
          "export async function reviewPullRequest(files: ChangedFile[]) {",
          "  const localFindings = [];",
          "  for (const file of files) {",
          "    localFindings.push(await runLocalFilePass(file)); // Focused per-file pass",
          "  }",
          "  return runCrossFileIntegrationPass(localFindings, files.map((f) => f.exports));",
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_intake",
        title: "Partition PR Into Disjoint File Units",
        summary: "Avoid cramming 30 diffs into one context window or overlapping owners.",
        activeEdgeIds: [],
      },
      {
        stepIndex: 1,
        nodeId: "node_file_pass_a",
        title: "Run Per-File Local Pass (Billing)",
        summary: "Dedicated attention catches subtle local bugs without cross-file noise.",
        activeEdgeIds: ["edge_intake_a"],
      },
      {
        stepIndex: 2,
        nodeId: "node_file_pass_b",
        title: "Run Per-File Local Pass (Auth)",
        summary: "Evaluates each changed file independently using consistent rubric criteria.",
        activeEdgeIds: ["edge_intake_b"],
      },
      {
        stepIndex: 3,
        nodeId: "node_cross_file_pass",
        title: "Execute Dedicated Cross-File Integration Pass",
        summary:
          "Combines local reports with exported signatures to catch contract breaks and contradictions.",
        activeEdgeIds: ["edge_a_cross", "edge_b_cross"],
      },
    ],
    defaultSettings: {
      fanoutMode: "parallel_single_turn",
      contextHandoff: "explicit_structured",
      coordinatorIncludesTask: true,
      decompositionStrategy: "adaptive_or_chained",
      breadthPartitioning: "non_overlapping",
      sessionStrategy: "named_resume",
      filesystemNote: "none",
    },
    presets: {
      reset: {
        stepIndex: 0,
        decompositionStrategy: "adaptive_or_chained",
        breadthPartitioning: "non_overlapping",
      },
      broken: {
        stepIndex: 1,
        decompositionStrategy: "monolithic_single_pass",
        breadthPartitioning: "narrow_overlapping",
      },
      reference_fix: {
        stepIndex: 3,
        decompositionStrategy: "adaptive_or_chained",
        breadthPartitioning: "non_overlapping",
      },
    },
  },
};
