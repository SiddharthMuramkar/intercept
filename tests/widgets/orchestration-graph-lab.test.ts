import { describe, expect, it } from "vitest";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { engine } from "@/widgets/engines/orchestration-graph-lab/engine";
import { computeOrchestrationDagLayout } from "@/widgets/engines/orchestration-graph-lab/layout";
import type { OrchestrationGraphLabConfig } from "@/widgets/engines/orchestration-graph-lab/schema";

const SAMPLE_CONFIG: OrchestrationGraphLabConfig = {
  widgetId: "widget-test-orchestration",
  scenarioMode: "coordinator-fanout",
  scenarioLabel: "Maritime Customs Multi-Agent Review",
  rankdir: "TB",
  initialStepIndex: 0,
  activeSettingFields: [
    "fanoutMode",
    "contextHandoff",
    "coordinatorIncludesTask",
    "breadthPartitioning",
  ],
  activeInvariantFields: [
    "fanoutMode",
    "contextHandoff",
    "coordinatorIncludesTask",
    "breadthPartitioning",
  ],
  nodes: [
    {
      id: "node_coordinator",
      label: "Coordinator",
      role: "coordinator",
      summary: "Decomposes the shipment dossier and dispatches specialists.",
      contextScope: "Full dossier summary and routing state",
      tools: ["Task"],
    },
    {
      id: "node_sub_tariff",
      label: "Tariff Subagent",
      role: "subagent",
      summary: "Verifies HS codes against customs schedules.",
      contextScope: "Isolated — receives only explicit prompt payload",
      tools: ["search_tariffs"],
      isIsolated: true,
    },
    {
      id: "node_sub_sanctions",
      label: "Sanctions Subagent",
      role: "subagent",
      summary: "Screens consignee entities against trade lists.",
      contextScope: "Isolated — receives only explicit prompt payload",
      tools: ["screen_entity"],
      isIsolated: true,
    },
    {
      id: "node_synthesizer",
      label: "Synthesis Hub",
      role: "synthesizer",
      summary: "Merges specialist findings with source citations.",
      contextScope: "Aggregated subagent outputs",
      tools: [],
    },
  ],
  edges: [
    {
      id: "edge_coord_tariff",
      source: "node_coordinator",
      target: "node_sub_tariff",
      label: "Task (HS codes)",
      kind: "task_spawn",
    },
    {
      id: "edge_coord_sanctions",
      source: "node_coordinator",
      target: "node_sub_sanctions",
      label: "Task (entities)",
      kind: "task_spawn",
    },
    {
      id: "edge_tariff_synth",
      source: "node_sub_tariff",
      target: "node_synthesizer",
      label: "Verified HS payload",
      kind: "explicit_handoff",
    },
    {
      id: "edge_sanctions_synth",
      source: "node_sub_sanctions",
      target: "node_synthesizer",
      label: "Screening payload",
      kind: "explicit_handoff",
    },
  ],
  files: [
    {
      fileId: "coordinator.ts",
      filename: "coordinator.ts",
      language: "typescript",
      lines: [
        "const options = {",
        "  allowedTools: ['Task'],",
        "  agents: { tariff: tariffDef, sanctions: sanctionsDef },",
        "};",
        "// Emit independent Task calls in one coordinator turn",
        "const results = await Promise.all([",
        "  spawn('tariff', explicitTariffBrief),",
        "  spawn('sanctions', explicitEntityBrief),",
        "]);",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_coordinator",
      title: "Partition Review Scope",
      summary: "Coordinator splits customs clearance into non-overlapping tracks.",
      activeEdgeIds: [],
    },
    {
      stepIndex: 1,
      nodeId: "node_sub_tariff",
      title: "Fan Out Tariff & Sanctions Subagents",
      summary: "Independent subagents launch concurrently with isolated contexts.",
      activeEdgeIds: ["edge_coord_tariff", "edge_coord_sanctions"],
    },
    {
      stepIndex: 2,
      nodeId: "node_synthesizer",
      title: "Aggregate Verified Findings",
      summary: "Coordinator verifies completeness and checks for coverage gaps.",
      activeEdgeIds: ["edge_tariff_synth", "edge_sanctions_synth"],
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
      fanoutMode: "parallel_single_turn",
      contextHandoff: "explicit_structured",
      coordinatorIncludesTask: true,
      breadthPartitioning: "non_overlapping",
    },
    broken: {
      stepIndex: 1,
      fanoutMode: "sequential_turns",
      contextHandoff: "assume_inherited",
      coordinatorIncludesTask: false,
      breadthPartitioning: "narrow_overlapping",
    },
    reference_fix: {
      stepIndex: 2,
      fanoutMode: "parallel_single_turn",
      contextHandoff: "explicit_structured",
      coordinatorIncludesTask: true,
      breadthPartitioning: "non_overlapping",
    },
  },
};

const SAMPLE_GOAL = {
  id: "goal-test-orchestration",
  title: "Repair Coordinator-Subagent Fan-Out",
  prompt: "Enable Task spawning, emit parallel calls, and pass explicit context.",
  successCriteriaSummary: "All four orchestration invariants pass.",
  checks: [
    {
      code: "TASK_TOOL_ALLOWED",
      description: "Coordinator includes Task in allowedTools",
      field: "coordinatorIncludesTask",
      expected: true,
    },
    {
      code: "PARALLEL_TURN_FANOUT",
      description: "Independent subagents spawn in one parallel turn",
      field: "fanoutMode",
      expected: "parallel_single_turn",
    },
    {
      code: "EXPLICIT_CONTEXT_HANDOFF",
      description: "Subagents receive explicit structured context payloads",
      field: "contextHandoff",
      expected: "explicit_structured",
    },
    {
      code: "BREADTH_PARTITIONING",
      description: "Subtasks cover non-overlapping breadth partitions",
      field: "breadthPartitioning",
      expected: "non_overlapping",
    },
  ],
};

describe("orchestration-graph-lab engine contract & layout", () => {
  it("passes the deterministic curriculum:verify dry-run harness within <=400 tokens", () => {
    const dryRun = runWidgetContractDryRun(engine, SAMPLE_CONFIG, SAMPLE_GOAL);
    expect(dryRun.errors).toEqual([]);
    expect(dryRun.passed).toBe(true);
    expect(dryRun.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("computes deterministic DAG node coordinates with dagre without overlapping sibling subagents", () => {
    const first = computeOrchestrationDagLayout(SAMPLE_CONFIG.nodes, SAMPLE_CONFIG.edges, "TB");
    const second = computeOrchestrationDagLayout(SAMPLE_CONFIG.nodes, SAMPLE_CONFIG.edges, "TB");
    expect(first).toEqual(second);
    expect(first.nodes).toHaveLength(4);

    const byId = new Map(first.nodes.map((n) => [n.node.id, n]));
    const coord = byId.get("node_coordinator");
    const tariff = byId.get("node_sub_tariff");
    const sanctions = byId.get("node_sub_sanctions");
    const synth = byId.get("node_synthesizer");

    expect(coord && tariff && sanctions && synth).toBeTruthy();
    if (coord && tariff && sanctions && synth) {
      expect(coord.y).toBeLessThan(tariff.y);
      expect(tariff.y).toBe(sanctions.y);
      expect(tariff.x).not.toBe(sanctions.x);
      expect(tariff.y).toBeLessThan(synth.y);
    }
  });

  it("rejects configs missing mandatory presets or referencing unknown edge nodes", () => {
    const badEdge = structuredClone(SAMPLE_CONFIG);
    badEdge.edges.push({
      id: "edge_bad",
      source: "node_coordinator",
      target: "node_ghost",
      label: "broken",
    });
    expect(engine.configSchema.safeParse(badEdge).success).toBe(false);

    const missingPreset = structuredClone(SAMPLE_CONFIG);
    delete missingPreset.presets.broken;
    expect(engine.configSchema.safeParse(missingPreset).success).toBe(false);
  });
});

describe("orchestration-graph-lab live consequence & Tutor command safety", () => {
  it("reports missing_spawn_tool when coordinator omits Task from allowedTools", () => {
    let state = engine.init(SAMPLE_CONFIG, "reset");
    state = engine.reduce(
      state,
      { type: "setSetting", field: "coordinatorIncludesTask", value: false },
      SAMPLE_CONFIG,
    );
    state = engine.reduce(state, { type: "setStep", stepIndex: 1 }, SAMPLE_CONFIG);
    const outcome = engine.describeConsequence(state, SAMPLE_CONFIG);
    expect(outcome.status).toBe("missing_spawn_tool");
    expect(outcome.healthy).toBe(false);
    expect(outcome.headline).toMatch(/Task/i);
  });

  it("reports context_loss when subagents assume inherited coordinator history", () => {
    let state = engine.init(SAMPLE_CONFIG, "reset");
    state = engine.reduce(
      state,
      { type: "setSetting", field: "contextHandoff", value: "assume_inherited" },
      SAMPLE_CONFIG,
    );
    state = engine.reduce(state, { type: "setStep", stepIndex: 1 }, SAMPLE_CONFIG);
    const outcome = engine.describeConsequence(state, SAMPLE_CONFIG);
    expect(outcome.status).toBe("context_loss");
    expect(outcome.healthy).toBe(false);
    expect(outcome.detail).toMatch(/isolated/i);
  });

  it("reports disk_mismatch when fork_session is assumed to revert filesystem edits", () => {
    const sessionCfg: OrchestrationGraphLabConfig = {
      ...SAMPLE_CONFIG,
      scenarioMode: "session-dag",
      activeSettingFields: ["sessionStrategy", "filesystemNote"],
      activeInvariantFields: ["sessionStrategy", "filesystemNote"],
      defaultSettings: {
        ...SAMPLE_CONFIG.defaultSettings,
        sessionStrategy: "fork_session",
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
          stepIndex: 2,
          sessionStrategy: "fresh_structured_summary",
          filesystemNote: "explicit_diff_hint",
        },
      },
    };
    const broken = engine.init(sessionCfg, "broken");
    expect(engine.describeConsequence(broken, sessionCfg).status).toBe("stale_context");

    const diskMismatch = engine.reduce(
      engine.init(sessionCfg, "reset"),
      { type: "setSetting", field: "filesystemNote", value: "assumed_reverted_by_fork" },
      sessionCfg,
    );
    expect(engine.describeConsequence(diskMismatch, sessionCfg).status).toBe("disk_mismatch");
  });

  it("only flags broken invariants listed in activeInvariantFields", () => {
    const decompCfg: OrchestrationGraphLabConfig = {
      ...SAMPLE_CONFIG,
      scenarioMode: "decomposition-patterns",
      activeSettingFields: ["decompositionStrategy", "breadthPartitioning"],
      activeInvariantFields: ["decompositionStrategy", "breadthPartitioning"],
      presets: {
        reset: { stepIndex: 0 },
        broken: {
          stepIndex: 1,
          decompositionStrategy: "monolithic_single_pass",
          breadthPartitioning: "narrow_overlapping",
          coordinatorIncludesTask: false,
        },
        reference_fix: {
          stepIndex: 2,
          decompositionStrategy: "adaptive_or_chained",
          breadthPartitioning: "non_overlapping",
        },
      },
    };
    const snap = engine.serializeForTutor(engine.init(decompCfg, "broken"), decompCfg, "lesson");
    expect(snap.brokenInvariants.map((i) => i.code).sort()).toEqual([
      "BREADTH_PARTITIONING",
      "DECOMPOSITION_STRATEGY",
    ]);
  });

  it("handles play/pause/tick deterministically without auto-looping and rejects invalid Tutor commands cleanly", () => {
    let state = engine.reduce(engine.init(SAMPLE_CONFIG, "reset"), { type: "play" }, SAMPLE_CONFIG);
    expect(state.playing).toBe(true);
    state = engine.reduce(state, { type: "tick" }, SAMPLE_CONFIG);
    expect(state.stepIndex).toBe(1);
    state = engine.reduce(state, { type: "tick" }, SAMPLE_CONFIG);
    expect(state.stepIndex).toBe(2);
    expect(state.playing).toBe(false);

    const before = JSON.stringify(state);
    const bad = engine.applyTutorCommand(
      state,
      { type: "highlightNode", nodeId: "nonexistent" },
      SAMPLE_CONFIG,
    );
    expect(bad.applied).toBe(false);
    expect(JSON.stringify(bad.nextState)).toBe(before);

    const goodPatch = engine.applyTutorCommand(
      state,
      { type: "applyConfigPatch", patch: { fanoutMode: "sequential_turns" } },
      SAMPLE_CONFIG,
    );
    expect(goodPatch.applied).toBe(true);
    expect(goodPatch.nextState.settings.fanoutMode).toBe("sequential_turns");
    expect(goodPatch.nextState.activePreset).toBeNull();
  });

  it("keeps worst-case Tutor snapshot valid and <= 400 tokens with max 5 recent actions", () => {
    let state = engine.init(SAMPLE_CONFIG, "broken");
    for (let i = 0; i < 8; i += 1) {
      state = engine.reduce(
        state,
        { type: "highlight", nodeId: "node_sub_sanctions", atMs: 1_000_000 + i },
        SAMPLE_CONFIG,
      );
    }
    const snap = engine.serializeForTutor(state, SAMPLE_CONFIG, "lesson");
    expect(WidgetStateSnapshotSchema.parse(snap)).toEqual(snap);
    expect(snap.recentActions.length).toBeLessThanOrEqual(5);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(engine.serializeForTutor(state, SAMPLE_CONFIG, "review").tutorPolicy).toBe("disabled");
    expect(engine.describeForA11y(state, SAMPLE_CONFIG)).toMatch(/Step 2 of 3/i);
  });
});
