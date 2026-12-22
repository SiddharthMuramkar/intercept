import type { WidgetConfig } from "@/curriculum/schema";
import { runtimeNotes } from "./runtime-notes";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-5-4-codebase-context",
  engineId: "context-window-budgeter",
  title: "Context Window Budgeter — Large Codebase Exploration",
  simplerViewSummary:
    "Follow a multi-phase audit of a large telemetry platform. Toggle subagent isolation, scratchpad files, phase summaries, crash-recovery manifests, and /compact to stop the model from drifting to generic 'typical patterns'.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Clean Phase 1 start with isolation and persistence safeguards enabled.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Phase 4 single-session sprawl: no subagent isolation, no scratchpad, no phase summaries, no manifest, and no /compact.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Phase 4 healthy: isolated discovery subagents, scratchpad, phase summary handoff, manifest export, and /compact active.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-5-4-codebase-drift",
    title: "Prevent Long-Session Drift & Enable Crash Recovery",
    prompt:
      "By Phase 4, the main session forgets exact module paths discovered in Phase 1 and starts guessing generic patterns. Enable all five large-codebase context safeguards.",
    successCriteriaSummary:
      "Subagent isolation, scratchpad persistence, phase summaries, crash-recovery manifests, and /compact all enabled.",
    checks: [
      {
        code: "SUBAGENT_ISOLATION",
        description: "Delegate verbose searches to isolated discovery subagents",
        field: "subagentIsolation",
        expected: true,
      },
      {
        code: "SCRATCHPAD",
        description: "Persist verified paths and symbols in a scratchpad file",
        field: "scratchpadEnabled",
        expected: true,
      },
      {
        code: "PHASE_SUMMARY",
        description: "Summarize completed phase findings before launching the next phase",
        field: "phaseSummaryEnabled",
        expected: true,
      },
      {
        code: "MANIFEST",
        description: "Export structured per-agent crash-recovery manifests",
        field: "crashRecoveryManifest",
        expected: true,
      },
      {
        code: "COMPACT",
        description: "Run /compact when discovery output fills extended exploration context",
        field: "compactApplied",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_system_prompt",
      "node_tool_definitions",
      "node_sliding_window",
      "node_tool_outputs",
      "node_lost_in_middle",
      "node_exploration_artifacts",
      "node_runtime_notes",
    ],
    fileIds: ["exploration-coordinator.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-5-4-codebase-context",
    variant: "codebase",
    title: "Aviation Telemetry Codebase Audit",
    windowBudgetTokens: 120_000,
    systemPromptTokens: 3_000,
    avgToolSchemaTokens: 600,
    rawToolOutputTokensPerCall: 6_500,
    trimmedToolOutputTokensPerCall: 900,
    historyTokensPerTurn: 1_800,
    retrievalTokensPerTurn: 2_200,
    caseFactsTokens: 700,
    steps: [
      {
        index: 0,
        turnNumber: 2,
        label: "Phase 1 — Repository map",
        description: "Locate billing ledger entrypoints, retry queues, and integration tests.",
        toolCallsSoFar: 3,
        retrievedDocsSoFar: 2,
        summarizationPasses: 0,
      },
      {
        index: 1,
        turnNumber: 7,
        label: "Phase 2 — Trace settlement flow",
        description:
          "Read 18 files spanning SensorIngestBus.ts and AnomalyAggregator.ts to trace edge cases.",
        toolCallsSoFar: 10,
        retrievedDocsSoFar: 6,
        summarizationPasses: 1,
      },
      {
        index: 2,
        turnNumber: 13,
        label: "Phase 3 — Cross-service dependency check",
        description:
          "Verbose grep/read outputs swell the main session; without isolation, exact class names erode.",
        toolCallsSoFar: 18,
        retrievedDocsSoFar: 11,
        summarizationPasses: 2,
      },
      {
        index: 3,
        turnNumber: 18,
        label: "Phase 4 — Crash resume & final design plan",
        description:
          "Coordinator resumes after process interruption and must cite exact classes rather than 'typical patterns'.",
        toolCallsSoFar: 24,
        retrievedDocsSoFar: 15,
        summarizationPasses: 3,
      },
    ],
    trackedFacts: [
      {
        id: "fact_class_a",
        label: "Ingest Class",
        exactValue: "SensorIngestBus.ts:118",
        softenedValue: "a typical event bus handler",
        introducedAtTurn: 2,
      },
      {
        id: "fact_class_b",
        label: "Dedupe Guard",
        exactValue: "ReplayWindowGuard.verify()",
        softenedValue: "standard idempotency middleware",
        introducedAtTurn: 7,
      },
      {
        id: "fact_manifest",
        label: "Test Suite Target",
        exactValue: "tests/ingest/replay.spec.ts",
        softenedValue: "the usual integration tests",
        introducedAtTurn: 2,
      },
    ],
    files: [
      {
        fileId: "exploration-coordinator.ts",
        filename: "exploration-coordinator.ts",
        language: "typescript",
        lines: [
          "const phase1 = await spawnSubagent('map-entrypoints'); // Isolates raw grep/file reads",
          "await writeFile('.audit/scratchpad.md', phase1.keyFindings);",
          "const manifest = await exportAgentManifest({ completed: ['phase1'], artifact: '.audit/scratchpad.md' });",
          "await compactSessionIfNeeded('/compact'); // Clear verbose discovery output",
          "await spawnSubagent('trace-dependencies', { initialContext: summarize(phase1), manifest });",
        ],
      },
    ],
    presets: {
      reset: {
        label: "Reset",
        description: "Phase 1 with all codebase context safeguards active.",
        stepIndex: 0,
        controls: {
          registeredToolCount: 10,
          pinCaseFacts: true,
          trimToolOutputs: true,
          slidingWindowEnabled: true,
          slidingWindowTurns: 6,
          summaryFirstHeaders: true,
          subagentIsolation: true,
          scratchpadEnabled: true,
          phaseSummaryEnabled: true,
          crashRecoveryManifest: true,
          compactApplied: true,
        },
      },
      broken: {
        label: "Load Broken State",
        description:
          "Phase 4 degraded session referencing generic patterns without recovery manifest.",
        stepIndex: 3,
        controls: {
          registeredToolCount: 14,
          pinCaseFacts: false,
          trimToolOutputs: false,
          slidingWindowEnabled: false,
          slidingWindowTurns: 18,
          summaryFirstHeaders: false,
          subagentIsolation: false,
          scratchpadEnabled: false,
          phaseSummaryEnabled: false,
          crashRecoveryManifest: false,
          compactApplied: false,
        },
      },
      reference_fix: {
        label: "Load Reference Fix",
        description: "Phase 4 recovered cleanly with exact class references and bounded context.",
        stepIndex: 3,
        controls: {
          registeredToolCount: 10,
          pinCaseFacts: true,
          trimToolOutputs: true,
          slidingWindowEnabled: true,
          slidingWindowTurns: 6,
          summaryFirstHeaders: true,
          subagentIsolation: true,
          scratchpadEnabled: true,
          phaseSummaryEnabled: true,
          crashRecoveryManifest: true,
          compactApplied: true,
        },
      },
    },
    runtimeNotes: [...runtimeNotes],
  },
};
