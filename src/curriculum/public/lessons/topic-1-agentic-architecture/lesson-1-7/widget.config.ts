import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-1-7-sessions",
  engineId: "orchestration-graph-lab",
  title: "Orchestration Graph Lab — Session Resumption & Forking DAG",
  simplerViewSummary:
    "Trace how a baseline analysis session branches cleanly with fork_session without reverting disk edits, and why stale tool outputs after big external refactors call for a fresh summary-seeded session.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Named baseline session ready to resume or fork cleanly.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Blindly resumes after major external refactors and assumes fork_session reverts files on disk.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Starts a fresh session seeded with a structured summary while tracking filesystem state separately.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-1-7-sessions",
    title: "Fix Stale Session Continuation & Filesystem Assumptions",
    prompt:
      "External refactors invalidated prior file-read tool outputs, yet the workflow blindly resumes the old session and expects fork_session to roll back disk edits. Switch to a safe continuation strategy and separate disk tracking from session branching.",
    successCriteriaSummary:
      "Stale sessions are replaced by a fresh summary-seeded session (or informed of diffs), and filesystem rollback is handled explicitly via git/checkpointing.",
    checks: [
      {
        code: "SESSION_STRATEGY",
        description: "Avoid blindly resuming a stale session after external file edits",
        field: "sessionStrategy",
        expected: "fresh_structured_summary",
      },
      {
        code: "FILESYSTEM_NOTE",
        description: "Track disk edits separately from conversation session forking",
        field: "filesystemNote",
        expected: "explicit_diff_hint",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_baseline", "node_fork_a", "node_fresh_summary", "node_disk_state"],
    fileIds: ["session-dag.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-1-7-sessions",
    scenarioMode: "session-dag",
    scenarioLabel: "Long-Running Architecture Migration Sessions",
    rankdir: "LR",
    initialStepIndex: 0,
    activeSettingFields: ["sessionStrategy", "filesystemNote"],
    activeInvariantFields: ["sessionStrategy", "filesystemNote"],
    nodes: [
      {
        id: "node_baseline",
        label: "Baseline Session (auth-audit)",
        role: "session",
        summary: "Named session holding initial schema and caller mapping.",
        contextScope: "Conversation transcript #1",
        tools: ["Read", "Grep"],
      },
      {
        id: "node_fork_a",
        label: "Fork Branch (Option A)",
        role: "session",
        summary: "Branches conversation state via fork_session without mutating baseline.",
        contextScope: "Remapped UUIDs from baseline",
        tools: ["Edit"],
      },
      {
        id: "node_fresh_summary",
        label: "Fresh Summary Session",
        role: "synthesizer",
        summary: "Clean context seeded with structured summary after major external refactors.",
        contextScope: "Compact structured summary only",
        tools: ["Read", "Edit"],
      },
      {
        id: "node_disk_state",
        label: "Working Tree (Disk)",
        role: "filesystem",
        summary: "Shared mutable filesystem—never cloned or reverted by fork_session.",
        contextScope: "External git / checkpointing required",
        tools: [],
      },
    ],
    edges: [
      {
        id: "edge_base_fork",
        source: "node_baseline",
        target: "node_fork_a",
        label: "fork_session",
        kind: "session_fork",
      },
      {
        id: "edge_base_fresh",
        source: "node_baseline",
        target: "node_fresh_summary",
        label: "structured summary",
        kind: "explicit_handoff",
      },
      {
        id: "edge_fork_disk",
        source: "node_fork_a",
        target: "node_disk_state",
        label: "writes persist on disk",
        kind: "disk_warning",
      },
    ],
    files: [
      {
        fileId: "session-dag.ts",
        filename: "session-dag.ts",
        language: "typescript",
        lines: [
          "// 1. Resume named session across breaks:",
          "//    claude --resume auth-audit",
          "// 2. Branch an experiment without mutating baseline history:",
          "const branch = await query({ prompt: testIdea, options: { resume: baseId, forkSession: true } });",
          "// 3. After major external refactors invalidate prior tool outputs:",
          "const fresh = await query({ prompt: structuredSummaryOfVerifiedFacts });",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_baseline",
        title: "Create Named Baseline Session",
        summary:
          "Persist the initial analysis under a stable name for --resume across work blocks.",
        activeEdgeIds: [],
      },
      {
        stepIndex: 1,
        nodeId: "node_fork_a",
        title: "Branch Exploration Via fork_session",
        summary:
          "fork_session copies transcript history with remapped UUIDs so the baseline stays clean.",
        activeEdgeIds: ["edge_base_fork"],
      },
      {
        stepIndex: 2,
        nodeId: "node_disk_state",
        title: "Remember Disk State Is Shared",
        summary:
          "Forking or resuming never reverts filesystem edits—use git or file checkpointing.",
        activeEdgeIds: ["edge_fork_disk"],
      },
      {
        stepIndex: 3,
        nodeId: "node_fresh_summary",
        title: "Start Fresh With Summary When Outputs Go Stale",
        summary:
          "After heavy external changes, seeding a clean session with verified facts beats dragging stale reads.",
        activeEdgeIds: ["edge_base_fresh"],
      },
    ],
    defaultSettings: {
      fanoutMode: "parallel_single_turn",
      contextHandoff: "explicit_structured",
      coordinatorIncludesTask: true,
      decompositionStrategy: "adaptive_or_chained",
      breadthPartitioning: "non_overlapping",
      sessionStrategy: "named_resume",
      filesystemNote: "explicit_diff_hint",
    },
    presets: {
      reset: {
        stepIndex: 0,
        sessionStrategy: "named_resume",
        filesystemNote: "explicit_diff_hint",
      },
      broken: {
        stepIndex: 1,
        sessionStrategy: "blind_resume_stale",
        filesystemNote: "assumed_reverted_by_fork",
      },
      reference_fix: {
        stepIndex: 3,
        sessionStrategy: "fresh_structured_summary",
        filesystemNote: "explicit_diff_hint",
      },
    },
  },
};
