import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-3-subagents",
  engineId: "orchestration-graph-lab",
  title: "Orchestration Graph Lab — Subagent Spawning & Context Passing",
  simplerViewSummary:
    "Verify the coordinator lists Task in allowedTools, fires independent subagents together in one turn, hands over full cited findings explicitly, and states research goals rather than rigid step checklists.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Valid coordinator setup with Task enabled and isolated subagents.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Omits Task from allowedTools, spawns sequentially one turn at a time, and omits prior findings.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Lists Task in allowedTools, fans out parallel calls in one turn, and passes full structured context.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-3-subagent-spawning",
    title: "Fix Coordinator Subagent Spawning & Explicit Context",
    prompt:
      "Your coordinator silently refuses to launch subagents, runs follow-ups sequentially across turns, and drops metadata needed by the synthesis specialist. Repair all three spawning invariants.",
    successCriteriaSummary:
      "Task is listed in coordinator allowedTools, independent calls emit in one parallel turn, and full structured content/metadata is passed explicitly.",
    checks: [
      {
        code: "TASK_TOOL_ALLOWED",
        description:
          'Coordinator includes "Task" in allowedTools alongside AgentDefinition entries',
        field: "coordinatorIncludesTask",
        expected: true,
      },
      {
        code: "PARALLEL_TURN_FANOUT",
        description: "Independent subagent calls are emitted together in one coordinator turn",
        field: "fanoutMode",
        expected: "parallel_single_turn",
      },
      {
        code: "EXPLICIT_CONTEXT_HANDOFF",
        description: "Complete findings and source metadata are passed explicitly to each subagent",
        field: "contextHandoff",
        expected: "explicit_structured",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_coordinator", "node_sub_patents", "node_sub_clinical", "node_sub_writer"],
    fileIds: ["spawn-config.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-3-subagents",
    scenarioMode: "subagent-spawning",
    scenarioLabel: "Biotech Literature & Patent Review Coordinator",
    rankdir: "TB",
    initialStepIndex: 0,
    activeSettingFields: ["coordinatorIncludesTask", "fanoutMode", "contextHandoff"],
    activeInvariantFields: ["coordinatorIncludesTask", "fanoutMode", "contextHandoff"],
    nodes: [
      {
        id: "node_coordinator",
        label: "Coordinator (allowedTools: Task)",
        role: "coordinator",
        summary: "Configures AgentDefinition boundaries and emits parallel Task calls.",
        contextScope: "Research goal + prior verified citations",
        tools: ["Task"],
      },
      {
        id: "node_sub_patents",
        label: "Patent Search Subagent",
        role: "subagent",
        summary: "Queries active patent families with explicit molecule identifiers.",
        contextScope: "Isolated — goal + molecule IDs",
        tools: ["search_patents", "get_claims"],
        isIsolated: true,
      },
      {
        id: "node_sub_clinical",
        label: "Clinical Trials Subagent",
        role: "subagent",
        summary: "Checks Phase II/III registries against completion dates.",
        contextScope: "Isolated — goal + trial endpoints",
        tools: ["search_trials", "read_protocol"],
        isIsolated: true,
      },
      {
        id: "node_sub_writer",
        label: "Synthesis Subagent",
        role: "synthesizer",
        summary: "Compiles final dossier from explicit structured findings and URLs.",
        contextScope: "Isolated — must receive full cited payloads",
        tools: ["format_dossier"],
        isIsolated: true,
      },
    ],
    edges: [
      {
        id: "edge_spawn_patents",
        source: "node_coordinator",
        target: "node_sub_patents",
        label: "Task #1 (parallel)",
        kind: "task_spawn",
      },
      {
        id: "edge_spawn_clinical",
        source: "node_coordinator",
        target: "node_sub_clinical",
        label: "Task #2 (parallel)",
        kind: "task_spawn",
      },
      {
        id: "edge_patents_writer",
        source: "node_sub_patents",
        target: "node_sub_writer",
        label: "Structured claims + URLs",
        kind: "explicit_handoff",
      },
      {
        id: "edge_clinical_writer",
        source: "node_sub_clinical",
        target: "node_sub_writer",
        label: "Trial rows + URLs",
        kind: "explicit_handoff",
      },
    ],
    files: [
      {
        fileId: "spawn-config.ts",
        filename: "spawn-config.ts",
        language: "typescript",
        lines: [
          "export const coordinatorOptions = {",
          '  allowedTools: ["Task"], // Required in CCAR-F v1.2 (renamed "Agent" in late-2026 SDK)',
          "  agents: {",
          "    patentScout: { description: 'Prior-art search', prompt: goalPrompt, tools: ['search_patents'] },",
          "    trialScout: { description: 'Clinical registry audit', prompt: trialGoal, tools: ['search_trials'] },",
          "    dossierWriter: { description: 'Cited brief synthesis', prompt: writerCriteria, tools: [] },",
          "  },",
          "};",
          "// Emit both independent Task tool_use blocks in ONE assistant turn",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_coordinator",
        title: "Verify Coordinator Declares Task & AgentDefinitions",
        summary:
          "Each specialist receives a scoped tool list and clear goal criteria, not rigid step scripts.",
        activeEdgeIds: [],
      },
      {
        stepIndex: 1,
        nodeId: "node_sub_patents",
        title: "Emit Multiple Task Calls In One Turn",
        summary:
          "Both independent lookups launch in parallel in a single coordinator turn to halve latency.",
        activeEdgeIds: ["edge_spawn_patents", "edge_spawn_clinical"],
      },
      {
        stepIndex: 2,
        nodeId: "node_sub_clinical",
        title: "Collect Complete Structured Results",
        summary:
          "Preserve exact source URLs, publication dates, and confidence notes alongside excerpts.",
        activeEdgeIds: [],
      },
      {
        stepIndex: 3,
        nodeId: "node_sub_writer",
        title: "Pass Full Payload Explicitly To Synthesis Subagent",
        summary:
          "Synthesis starts with zero memory of sibling runs, so all verified findings go into its prompt.",
        activeEdgeIds: ["edge_patents_writer", "edge_clinical_writer"],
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
        coordinatorIncludesTask: true,
        fanoutMode: "parallel_single_turn",
        contextHandoff: "explicit_structured",
      },
      broken: {
        stepIndex: 1,
        coordinatorIncludesTask: false,
        fanoutMode: "sequential_turns",
        contextHandoff: "assume_inherited",
      },
      reference_fix: {
        stepIndex: 3,
        coordinatorIncludesTask: true,
        fanoutMode: "parallel_single_turn",
        contextHandoff: "explicit_structured",
      },
    },
  },
};
