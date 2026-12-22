import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { engine } from "@/widgets/engines/batch-vs-realtime-calculator/engine";
import type { BatchVsRealtimeConfig } from "@/widgets/engines/batch-vs-realtime-calculator/schema";

const sampleConfig: BatchVsRealtimeConfig = {
  widgetId: "widget-test-batch-calculator",
  scenarioLabel: "Mixed PR & Overnight Extraction Workloads",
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
      fileId: "batch-pipeline.ts",
      filename: "batch-pipeline.ts",
      language: "typescript",
      lines: [
        "const sample = await runSyncSample(docs.slice(0, 10));",
        "const batch = await client.messages.batches.create({ requests });",
        "const byId = new Map(results.map((r) => [r.custom_id, r]));",
        "const failedIds = results.filter((r) => r.result.type !== 'succeeded').map((r) => r.custom_id);",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_lane_router",
      title: "Separate sync vs batch lanes",
      summary: "Keep blocking and multi-turn tool calls on Sync; route overnight bulk to Batches.",
    },
    {
      stepIndex: 1,
      nodeId: "node_cadence_planner",
      title: "Size cadence against 24h window",
      summary: "Account for cadence + 24h max batch window + retry buffer inside the SLA.",
    },
    {
      stepIndex: 2,
      nodeId: "node_custom_id_map",
      title: "Correlate via custom_id",
      summary: "Batch .jsonl outputs arrive out of order; never match by array index.",
    },
    {
      stepIndex: 3,
      nodeId: "node_selective_retry",
      title: "Retry only failed custom_ids",
      summary: "Chunk oversized docs and never resubmit succeeded items.",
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
};

const sampleGoal: BreakFixGoalSpec = {
  id: "goal-test-batch",
  title: "Fix Sync vs Message Batches Architecture",
  prompt:
    "Route blocking and multi-turn flows to Sync, overnight bulk to Batches, size cadence under SLA, correlate by custom_id, and retry selectively.",
  successCriteriaSummary: "All architectural batch invariants pass with zero §17 math.",
  checks: [
    {
      code: "SYNC_PREMERGE",
      description: "Blocking pre-merge uses Sync API",
      field: "preMergeLane",
      expected: "sync",
    },
    {
      code: "SYNC_MULTITURN",
      description: "Multi-turn tool calls use Sync API",
      field: "multiTurnLane",
      expected: "sync",
    },
    {
      code: "BATCH_OVERNIGHT",
      description: "Overnight async work uses Message Batches",
      field: "overnightLane",
      expected: "batch",
    },
    {
      code: "CUSTOM_ID_CORRELATION",
      description: "Correlate unordered results via custom_id",
      field: "correlationMode",
      expected: "custom_id",
    },
    {
      code: "SELECTIVE_RETRY",
      description: "Retry only failed custom_ids",
      field: "retryPolicy",
      expected: "selective_failed_custom_ids",
    },
    {
      code: "SYNC_SAMPLE_FIRST",
      description: "Refine prompt on sync sample first",
      field: "preBatchSyncSample",
      expected: true,
    },
  ],
};

describe("batch-vs-realtime-calculator engine", () => {
  it("passes the deterministic Widget contract dry-run (<=400 tokens)", () => {
    const res = runWidgetContractDryRun(engine, sampleConfig, sampleGoal);
    expect(res.errors).toEqual([]);
    expect(res.passed).toBe(true);
    for (const tokens of Object.values(res.snapshotTokens)) {
      expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }
  });

  it("detects blocking SLA violations, multi-turn misuse, order corruption, cadence misses, and full-batch waste", () => {
    const broken = engine.init(sampleConfig, "broken");
    expect(engine.describeConsequence(broken, sampleConfig).status).toBe("blocking_sla_violation");

    const s1 = engine.reduce(
      broken,
      { type: "setSetting", field: "preMergeLane", value: "sync" },
      sampleConfig,
    );
    expect(engine.describeConsequence(s1, sampleConfig).status).toBe("multi_turn_unsupported");

    const s2 = engine.reduce(
      s1,
      { type: "setSetting", field: "multiTurnLane", value: "sync" },
      sampleConfig,
    );
    expect(engine.describeConsequence(s2, sampleConfig).status).toBe("order_corruption");

    const s3 = engine.reduce(
      s2,
      { type: "setSetting", field: "correlationMode", value: "custom_id" },
      sampleConfig,
    );
    // cadence 24 + max batch window 24 + retry buffer 4 = 52 > SLA 36
    const slaMiss = engine.describeConsequence(s3, sampleConfig);
    expect(slaMiss.status).toBe("sla_cadence_miss");
    expect(slaMiss.slaHeadroomHours).toBe(-16);

    const s4 = engine.reduce(
      s3,
      { type: "setSetting", field: "cadenceHours", value: 8 },
      sampleConfig,
    );
    expect(engine.describeConsequence(s4, sampleConfig).status).toBe("full_batch_waste");

    const s5 = engine.reduce(
      s4,
      { type: "setSetting", field: "retryPolicy", value: "selective_failed_custom_ids" },
      sampleConfig,
    );
    expect(engine.describeConsequence(s5, sampleConfig).status).toBe("unvalidated_prompt_risk");

    const s6 = engine.reduce(
      s5,
      { type: "setSetting", field: "preBatchSyncSample", value: true },
      sampleConfig,
    );
    expect(engine.describeConsequence(s6, sampleConfig).status).toBe("oversized_retry_loop");

    const fixed = engine.reduce(
      s6,
      { type: "setSetting", field: "chunkOversizedDocs", value: true },
      sampleConfig,
    );
    const healthy = engine.describeConsequence(fixed, sampleConfig);
    expect(healthy.status).toBe("healthy");
    expect(healthy.slaHeadroomHours).toBe(0);
    expect(healthy.healthy).toBe(true);
  });

  it("rejects out-of-range cadence or invalid lane patches and stays <=400 tokens", () => {
    const base = engine.init(sampleConfig, "broken");
    const badCadence = engine.applyTutorCommand(
      base,
      { type: "applyConfigPatch", patch: { cadenceHours: 999 } },
      sampleConfig,
    );
    expect(badCadence.applied).toBe(false);
    expect(badCadence.nextState).toBe(base);

    const goodPatch = engine.applyTutorCommand(
      base,
      { type: "applyConfigPatch", patch: { preMergeLane: "sync", cadenceHours: 4 } },
      sampleConfig,
    );
    expect(goodPatch.applied).toBe(true);
    const snap = engine.serializeForTutor(goodPatch.nextState, sampleConfig, "lesson");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });
});
