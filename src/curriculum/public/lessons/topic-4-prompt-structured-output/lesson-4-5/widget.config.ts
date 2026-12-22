import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-4-5-batch",
  engineId: "batch-vs-realtime-calculator",
  title: "Batch vs. Realtime Architecture Calculator",
  simplerViewSummary:
    "Split urgent blocking jobs (Express Sync lane) from overnight bulk work (Cargo Batch lane), keep cadence inside your SLA deadline, match unordered results by custom_id, and retry only failed items.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description:
        "Runs all workloads synchronously — safe latency, misses batch cost class on async work.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        "Blocking pre-merge and multi-turn workflows misrouted to Batch, 24h cadence misses 36h SLA, array-index correlation, full-batch resubmission.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Sync for blocking/multi-turn, Batch for overnight bulk on 8h cadence, custom_id correlation, selective retry, sync pre-validation, oversized chunking.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-4-5-batch",
    title: "Repair Hybrid Sync + Message Batches Architecture",
    prompt:
      "Pre-merge CI checks stall waiting up to 24h, multi-turn calls fail inside a batch, results scramble out of order, and one failure resubmits the whole batch. Configure every Task 4.5 architectural safeguard cleanly.",
    successCriteriaSummary: "All six architectural batch checks pass within the 36h SLA.",
    checks: [
      {
        code: "SYNC_PREMERGE",
        description: "Keep blocking pre-merge PR checks on the synchronous Messages API",
        field: "preMergeLane",
        expected: "sync",
      },
      {
        code: "SYNC_MULTITURN",
        description: "Keep multi-turn tool workflows on the synchronous Messages API",
        field: "multiTurnLane",
        expected: "sync",
      },
      {
        code: "BATCH_OVERNIGHT",
        description: "Route non-blocking overnight extraction to Message Batches",
        field: "overnightLane",
        expected: "batch",
      },
      {
        code: "CUSTOM_ID_CORRELATION",
        description: "Correlate unordered .jsonl outputs using custom_id",
        field: "correlationMode",
        expected: "custom_id",
      },
      {
        code: "SELECTIVE_RETRY",
        description: "Retry only failed custom_ids instead of resubmitting the entire batch",
        field: "retryPolicy",
        expected: "selective_failed_custom_ids",
      },
      {
        code: "SYNC_SAMPLE_FIRST",
        description: "Validate and refine prompts on a small sync sample before bulk batching",
        field: "preBatchSyncSample",
        expected: true,
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: [
      "node_lane_router",
      "node_cadence_planner",
      "node_custom_id_map",
      "node_selective_retry",
    ],
    fileIds: ["batch-strategy.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-4-5-batch",
    scenarioLabel: "Task 4.5 · Sync vs Message Batches",
    initialStepIndex: 0,
    slaWindowHours: 36,
    retryBufferHours: 4,
    nodes: [
      { id: "node_lane_router", label: "Lane Router" },
      { id: "node_cadence_planner", label: "SLA Cadence" },
      { id: "node_custom_id_map", label: "custom_id Map" },
      { id: "node_selective_retry", label: "Selective Retry" },
    ],
    files: [
      {
        fileId: "batch-strategy.ts",
        filename: "batch-strategy.ts",
        language: "typescript",
        lines: [
          "await validatePromptOnSyncSample(docs.slice(0, 10));",
          "const batch = await client.messages.batches.create({ requests });",
          "const resultsById = new Map(lines.map((row) => [row.custom_id, row.result]));",
          "const retryIds = lines.filter((r) => r.result.type !== 'succeeded').map((r) => r.custom_id);",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_lane_router",
        title: "Match API lane to latency & turn shape",
        summary:
          "Blocking and multi-turn flows need Sync; non-blocking overnight bulk fits Batches.",
      },
      {
        stepIndex: 1,
        nodeId: "node_cadence_planner",
        title: "Budget cadence + 24h window + retry buffer",
        summary:
          "Most batches finish faster, but SLA planning must assume the full 24h max window.",
      },
      {
        stepIndex: 2,
        nodeId: "node_custom_id_map",
        title: "Correlate unordered outputs by custom_id",
        summary: "Never zip batch output lines against submission array indices.",
      },
      {
        stepIndex: 3,
        nodeId: "node_selective_retry",
        title: "Retry selectively & chunk oversized items",
        summary:
          "Validate prompts synchronously first; resubmit only failed custom_ids with targeted fixes.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        preMergeLane: "sync",
        multiTurnLane: "sync",
        overnightLane: "sync",
        cadenceHours: 8,
        correlationMode: "custom_id",
        retryPolicy: "selective_failed_custom_ids",
        preBatchSyncSample: true,
        chunkOversizedDocs: true,
      },
      broken: {
        stepIndex: 0,
        preMergeLane: "batch",
        multiTurnLane: "batch",
        overnightLane: "batch",
        cadenceHours: 24,
        correlationMode: "array_index_order",
        retryPolicy: "resubmit_entire_batch",
        preBatchSyncSample: false,
        chunkOversizedDocs: false,
      },
      reference_fix: {
        stepIndex: 3,
        preMergeLane: "sync",
        multiTurnLane: "sync",
        overnightLane: "batch",
        cadenceHours: 8,
        correlationMode: "custom_id",
        retryPolicy: "selective_failed_custom_ids",
        preBatchSyncSample: true,
        chunkOversizedDocs: true,
      },
    },
  },
};
