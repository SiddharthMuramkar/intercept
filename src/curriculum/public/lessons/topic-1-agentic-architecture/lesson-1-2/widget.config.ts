import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-2-orchestration",
  engineId: "orchestration-graph-lab",
  title: "Orchestration Graph Lab — Hub-and-Spoke Fan-Out",
  simplerViewSummary:
    "Watch a research coordinator split a complex question into distinct non-overlapping tracks, hand each isolated subagent the context it needs, and synthesize the findings back at the hub.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Healthy hub-and-spoke research DAG before dispatching subagents.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Runs subagents sequentially, assumes inherited context, and delegates narrow overlapping partitions.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Dispatches non-overlapping subagents in parallel with explicit structured payloads and hub synthesis.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-2-coordinator-fanout",
    title: "Repair Coordinator-Subagent Fan-Out & Isolation",
    prompt:
      "Your multi-agent research pipeline loses key prior findings, runs slowly across sequential turns, and misses major subtopics during synthesis. Fix the coordinator dispatch, context handoff, and breadth partitioning settings.",
    successCriteriaSummary:
      "Coordinator emits independent subagents in one parallel turn, supplies explicit structured context to isolated subagents, and partitions breadth without overlap or blind spots.",
    checks: [
      {
        code: "PARALLEL_TURN_FANOUT",
        description: "Dispatch independent subagents dynamically in one parallel coordinator turn",
        field: "fanoutMode",
        expected: "parallel_single_turn",
      },
      {
        code: "EXPLICIT_CONTEXT_HANDOFF",
        description: "Pass explicit structured findings and metadata to isolated subagents",
        field: "contextHandoff",
        expected: "explicit_structured",
      },
      {
        code: "BREADTH_PARTITIONING",
        description: "Partition subtasks into non-overlapping breadth tracks with gap refinement",
        field: "breadthPartitioning",
        expected: "non_overlapping",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_coordinator",
      "node_sub_tariff",
      "node_sub_filings",
      "node_sub_policy",
      "node_synthesizer",
    ],
    fileIds: ["research-coordinator.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-2-orchestration",
    scenarioMode: "coordinator-fanout",
    scenarioLabel: "Energy Grid Compliance Research System",
    rankdir: "TB",
    initialStepIndex: 0,
    activeSettingFields: ["fanoutMode", "contextHandoff", "breadthPartitioning"],
    activeInvariantFields: ["fanoutMode", "contextHandoff", "breadthPartitioning"],
    nodes: [
      {
        id: "node_coordinator",
        label: "Coordinator Hub",
        role: "coordinator",
        summary: "Owns routing, complexity triage, error handling, and observability.",
        contextScope: "User brief + verified facts + gap tracker",
        tools: ["Task"],
      },
      {
        id: "node_sub_tariff",
        label: "Rate Tariff Subagent",
        role: "subagent",
        summary: "Audits regional interconnection fee schedules.",
        contextScope: "Isolated — explicit tariff brief only",
        tools: ["search_tariffs", "fetch_doc"],
        isIsolated: true,
      },
      {
        id: "node_sub_filings",
        label: "Docket Filings Subagent",
        role: "subagent",
        summary: "Extracts deadlines from regulatory dockets.",
        contextScope: "Isolated — explicit docket brief only",
        tools: ["search_dockets", "fetch_doc"],
        isIsolated: true,
      },
      {
        id: "node_sub_policy",
        label: "Grid Policy Subagent",
        role: "subagent",
        summary: "Summarizes reserve-margin rule revisions.",
        contextScope: "Isolated — explicit policy brief only",
        tools: ["search_policy", "fetch_doc"],
        isIsolated: true,
      },
      {
        id: "node_synthesizer",
        label: "Synthesis & Gap Gate",
        role: "synthesizer",
        summary: "Merges cited subagent reports and schedules refinement if gaps remain.",
        contextScope: "Structured findings + source URLs + coverage matrix",
        tools: [],
      },
    ],
    edges: [
      {
        id: "edge_coord_tariff",
        source: "node_coordinator",
        target: "node_sub_tariff",
        label: "Tariff scope",
        kind: "task_spawn",
      },
      {
        id: "edge_coord_filings",
        source: "node_coordinator",
        target: "node_sub_filings",
        label: "Docket scope",
        kind: "task_spawn",
      },
      {
        id: "edge_coord_policy",
        source: "node_coordinator",
        target: "node_sub_policy",
        label: "Policy scope",
        kind: "task_spawn",
      },
      {
        id: "edge_tariff_synth",
        source: "node_sub_tariff",
        target: "node_synthesizer",
        label: "Cited fees",
        kind: "explicit_handoff",
      },
      {
        id: "edge_filings_synth",
        source: "node_sub_filings",
        target: "node_synthesizer",
        label: "Cited dockets",
        kind: "explicit_handoff",
      },
      {
        id: "edge_policy_synth",
        source: "node_sub_policy",
        target: "node_synthesizer",
        label: "Cited rules",
        kind: "explicit_handoff",
      },
    ],
    files: [
      {
        fileId: "research-coordinator.ts",
        filename: "research-coordinator.ts",
        language: "typescript",
        lines: [
          "export async function runResearchHub(query: QueryBrief) {",
          "  const tracks = partitionByComplexity(query); // Dynamic, non-overlapping",
          "  if (tracks.length === 1) return runSingleSpecialist(tracks[0]);",
          "  const reports = await Promise.all(",
          "    tracks.map((track) => spawnSubagent(track.agent, { goal: track.goal, facts: query.verifiedFacts })),",
          "  );",
          "  const gaps = evaluateCoverageMatrix(query.scope, reports);",
          "  return gaps.length > 0 ? refineGaps(gaps, reports) : synthesizeWithCitations(reports);",
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_coordinator",
        title: "Assess Complexity & Partition Breadth",
        summary:
          "Coordinator picks only the subagents needed for this query and assigns disjoint tracks.",
        activeEdgeIds: [],
      },
      {
        stepIndex: 1,
        nodeId: "node_sub_tariff",
        title: "Parallel Fan-Out With Explicit Briefs",
        summary:
          "Tariff, Docket, and Policy subagents launch concurrently with clean isolated contexts.",
        activeEdgeIds: ["edge_coord_tariff", "edge_coord_filings", "edge_coord_policy"],
      },
      {
        stepIndex: 2,
        nodeId: "node_sub_policy",
        title: "Subagents Return Cited Structured Findings",
        summary:
          "Each specialist returns verified excerpts and source metadata back to the hub only.",
        activeEdgeIds: ["edge_tariff_synth", "edge_filings_synth", "edge_policy_synth"],
      },
      {
        stepIndex: 3,
        nodeId: "node_synthesizer",
        title: "Evaluate Gaps & Synthesize Report",
        summary:
          "Hub checks coverage against the original scope and runs a targeted follow-up only if gaps exist.",
        activeEdgeIds: [],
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
        fanoutMode: "parallel_single_turn",
        contextHandoff: "explicit_structured",
        breadthPartitioning: "non_overlapping",
      },
      broken: {
        stepIndex: 1,
        fanoutMode: "fixed_full_pipeline",
        contextHandoff: "assume_inherited",
        breadthPartitioning: "narrow_overlapping",
      },
      reference_fix: {
        stepIndex: 3,
        fanoutMode: "parallel_single_turn",
        contextHandoff: "explicit_structured",
        breadthPartitioning: "non_overlapping",
      },
    },
  },
};
