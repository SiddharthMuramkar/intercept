import { describe, expect, it } from "vitest";
import { widgetConfig } from "@/curriculum/public/lessons/topic-1-agentic-architecture/lesson-1-1/widget.config";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { engine } from "@/widgets/engines/agent-loop-stepper/engine";
import type { AgentLoopStepperConfig } from "@/widgets/engines/agent-loop-stepper/schema";

const config: AgentLoopStepperConfig = engine.configSchema.parse(widgetConfig.engineConfig);

function load(presetId: string) {
  return engine.init(config, presetId);
}

describe("agent-loop-stepper engine contract (Lesson 1.1)", () => {
  it("passes the curriculum:verify deterministic dry-run (Reset -> Broken fails Break/Fix -> Reference Fix passes, <=400 tokens)", () => {
    const result = runWidgetContractDryRun(
      engine,
      widgetConfig.engineConfig,
      widgetConfig.goalSpec,
    );
    expect(result.errors).toEqual([]);
    expect(result.passed).toBe(true);
    for (const tokens of Object.values(result.snapshotTokens)) {
      expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }
  });

  it("exposes every cross-link target the lesson config declares", () => {
    const targets = engine.listValidTargets(config);
    expect([...targets.nodeIds].sort()).toEqual([...widgetConfig.crossLinkTargets.nodeIds].sort());
    expect(targets.fileIds).toEqual(widgetConfig.crossLinkTargets.fileIds);
    expect(targets.maxStepIndex).toBe(widgetConfig.crossLinkTargets.stepCount - 1);
    expect([...targets.presetIds].sort()).toEqual(["broken", "reference_fix", "reset"]);
  });

  it("rejects an engine config whose alternate traces disagree on step count", () => {
    const bad = structuredClone(widgetConfig.engineConfig) as {
      alternateTraces: { max_tokens: unknown[] };
    };
    bad.alternateTraces.max_tokens.pop();
    expect(engine.configSchema.safeParse(bad).success).toBe(false);
  });
});

describe("agent-loop-stepper reducer", () => {
  it("steps manually with next/prev and clamps at both ends", () => {
    let state = load("reset");
    expect(state.stepIndex).toBe(0);
    state = engine.reduce(state, { type: "prev" }, config);
    expect(state.stepIndex).toBe(0);
    for (let i = 0; i < 10; i += 1) {
      state = engine.reduce(state, { type: "next" }, config);
    }
    expect(state.stepIndex).toBe(4);
    state = engine.reduce(state, { type: "setStep", stepIndex: 2 }, config);
    expect(state.stepIndex).toBe(2);
  });

  it("never auto-loops: play advances one step per tick and stops on the final step", () => {
    let state = engine.reduce(load("reset"), { type: "play" }, config);
    expect(state.playing).toBe(true);
    for (let i = 0; i < 4; i += 1) {
      state = engine.reduce(state, { type: "tick" }, config);
    }
    expect(state.stepIndex).toBe(4);
    expect(state.playing).toBe(false);
    state = engine.reduce(state, { type: "tick" }, config);
    expect(state.stepIndex).toBe(4);
  });

  it("restarts from step 0 when play is pressed on the final step (a manual action, still no loop)", () => {
    let state = engine.reduce(load("reference_fix"), { type: "play" }, config);
    expect(state.stepIndex).toBe(0);
    expect(state.playing).toBe(true);
    state = engine.reduce(state, { type: "pause" }, config);
    expect(state.playing).toBe(false);
  });

  it("is pure: the input state is never mutated", () => {
    const state = load("reset");
    const frozen = JSON.stringify(state);
    engine.reduce(
      state,
      { type: "setSetting", field: "terminationMode", value: "text_presence" },
      config,
    );
    expect(JSON.stringify(state)).toBe(frozen);
  });
});

describe("agent-loop-stepper live consequence readout", () => {
  it("text-presence termination aborts on the first tool_use response before any tool runs", () => {
    const state = engine.reduce(
      load("reset"),
      { type: "setSetting", field: "terminationMode", value: "text_presence" },
      config,
    );
    const atRouter = engine.reduce(state, { type: "setStep", stepIndex: 1 }, config);
    const consequence = engine.describeConsequence(atRouter, config);
    expect(consequence.status).toBe("premature_exit");
    expect(consequence.toolsExecuted).toBe(0);
    expect(consequence.toolsRequested).toBe(2);
    expect(consequence.headline).toMatch(/text/i);
  });

  it("splitting parallel tool_results (or prefixing text) surfaces the API 400 on the bundle step", () => {
    const state = engine.reduce(
      load("reset"),
      { type: "setSetting", field: "toolResultBundling", value: "split_with_prefix_text" },
      config,
    );
    const beforeBundle = engine.reduce(state, { type: "setStep", stepIndex: 2 }, config);
    expect(engine.describeConsequence(beforeBundle, config).status).toBe("running");
    const atBundle = engine.reduce(state, { type: "setStep", stepIndex: 3 }, config);
    const consequence = engine.describeConsequence(atBundle, config);
    expect(consequence.status).toBe("api_error");
    expect(consequence.detail).toContain("tool_use ids were found without tool_result blocks");
    expect(consequence.toolsExecuted).toBe(2);
  });

  it("bundled tool_results complete cleanly on end_turn", () => {
    const end = engine.reduce(load("reset"), { type: "setStep", stepIndex: 4 }, config);
    const consequence = engine.describeConsequence(end, config);
    expect(consequence.status).toBe("completed");
    expect(consequence.toolsExecuted).toBe(2);
  });

  it("max_tokens trace: without the guard the truncated tool_use input is executed; with it the turn is discarded", () => {
    let state = engine.reduce(load("reset"), { type: "setTrace", trace: "max_tokens" }, config);
    state = engine.reduce(state, { type: "setStep", stepIndex: 2 }, config);
    expect(engine.describeConsequence(state, config).status).toBe("running");

    const unguarded = engine.reduce(
      state,
      { type: "setSetting", field: "guardMaxTokensToolUse", value: false },
      config,
    );
    const bad = engine.describeConsequence(unguarded, config);
    expect(bad.status).toBe("executed_truncated_tool");
    expect(bad.detail).toMatch(/malformed|incomplete|truncated/i);
  });

  it("pause_turn trace: treating it as end_turn returns a half-finished answer; resuming unchanged continues", () => {
    let state = engine.reduce(load("reset"), { type: "setTrace", trace: "pause_turn" }, config);
    state = engine.reduce(state, { type: "setStep", stepIndex: 2 }, config);
    expect(engine.describeConsequence(state, config).status).toBe("running");

    const mishandled = engine.reduce(
      state,
      { type: "setSetting", field: "pauseTurnHandling", value: "treat_as_end_turn" },
      config,
    );
    expect(engine.describeConsequence(mishandled, config).status).toBe("premature_exit");

    const done = engine.reduce(state, { type: "setStep", stepIndex: 4 }, config);
    expect(engine.describeConsequence(done, config).status).toBe("completed");
  });

  it("changing trace keeps settings but returns to step 0", () => {
    let state = load("broken");
    state = engine.reduce(state, { type: "setTrace", trace: "pause_turn" }, config);
    expect(state.stepIndex).toBe(0);
    expect(state.settings.terminationMode).toBe("text_presence");
  });
});

describe("agent-loop-stepper Break/Fix goal", () => {
  it("fails on the Broken preset with a diagnostic per failing check and passes on the Reference Fix", () => {
    const broken = engine.evaluateGoal(load("broken"), widgetConfig.goalSpec, config);
    expect(broken.passed).toBe(false);
    expect(broken.score).toBe(0);
    expect(broken.diagnostics).toHaveLength(4);

    const fixed = engine.evaluateGoal(load("reference_fix"), widgetConfig.goalSpec, config);
    expect(fixed.passed).toBe(true);
    expect(fixed.score).toBe(1);
  });

  it("awards partial credit as the learner repairs one setting at a time", () => {
    let state = load("broken");
    state = engine.reduce(
      state,
      { type: "setSetting", field: "terminationMode", value: "stop_reason" },
      config,
    );
    const result = engine.evaluateGoal(state, widgetConfig.goalSpec, config);
    expect(result.passed).toBe(false);
    expect(result.score).toBe(0.25);
  });
});

describe("agent-loop-stepper Tutor commands (allowlisted, validated, non-destructive on rejection)", () => {
  it("highlightNode focuses a known node and labels the action", () => {
    const result = engine.applyTutorCommand(
      load("reset"),
      { type: "highlightNode", nodeId: "node_stop_reason_router" },
      config,
    );
    expect(result.applied).toBe(true);
    expect(result.label).toContain("stop_reason Router");
    expect(result.nextState.focusTarget).toEqual({ kind: "node", id: "node_stop_reason_router" });
  });

  it.each([
    [{ type: "highlightNode", nodeId: "node_nope" }],
    [{ type: "focusLineRange", fileId: "other.ts", startLine: 1, endLine: 2 }],
    [{ type: "focusLineRange", fileId: "agent-loop.ts", startLine: 1, endLine: 99 }],
    [{ type: "loadPreset", presetId: "nope" }],
    [{ type: "setStep", stepIndex: 5 }],
    [{ type: "applyConfigPatch", patch: { terminationMode: "vibes" } }],
    [{ type: "applyConfigPatch", patch: { unknownField: true } }],
    [{ type: "deleteEverything" }],
    [{ type: "highlightNode", nodeId: "node_model_request", extra: 1 }],
  ])("rejects %j without changing state", (raw) => {
    const state = load("reset");
    const before = JSON.stringify(state);
    const result = engine.applyTutorCommand(state, raw as never, config);
    expect(result.applied).toBe(false);
    expect(result.reason).toBeTruthy();
    expect(JSON.stringify(result.nextState)).toBe(before);
  });

  it("focusLineRange, setStep, loadPreset, showSimplerView and applyConfigPatch apply against active config IDs", () => {
    let state = load("reset");
    let r = engine.applyTutorCommand(
      state,
      { type: "focusLineRange", fileId: "agent-loop.ts", startLine: 5, endLine: 8 },
      config,
    );
    expect(r.applied).toBe(true);
    expect(r.nextState.focusTarget).toEqual({
      kind: "lines",
      id: "agent-loop.ts:5-8",
    });
    state = r.nextState;

    r = engine.applyTutorCommand(state, { type: "setStep", stepIndex: 3 }, config);
    expect(r.nextState.stepIndex).toBe(3);

    r = engine.applyTutorCommand(r.nextState, { type: "loadPreset", presetId: "broken" }, config);
    expect(r.nextState.settings.terminationMode).toBe("text_presence");
    expect(r.nextState.activePreset).toBe("broken");

    r = engine.applyTutorCommand(r.nextState, { type: "showSimplerView", active: true }, config);
    expect(r.nextState.simplerViewActive).toBe(true);

    r = engine.applyTutorCommand(
      r.nextState,
      {
        type: "applyConfigPatch",
        patch: { terminationMode: "stop_reason", guardMaxTokensToolUse: true },
      },
      config,
    );
    expect(r.applied).toBe(true);
    expect(r.nextState.settings.terminationMode).toBe("stop_reason");
    expect(r.nextState.settings.guardMaxTokensToolUse).toBe(true);
    expect(r.nextState.activePreset).toBeNull();
  });
});

describe("agent-loop-stepper serializeForTutor / describeForA11y", () => {
  it("snapshot names exact on-screen labels, broken invariants, diff from initial and focus", () => {
    let state = load("broken");
    state = engine.reduce(state, { type: "highlight", nodeId: "node_stop_reason_router" }, config);
    const snap = engine.serializeForTutor(state, config, "lesson");
    expect(WidgetStateSnapshotSchema.parse(snap)).toEqual(snap);
    expect(snap.engineKind).toBe("agent-loop-stepper");
    expect(snap.activePreset).toBe("broken");
    expect(snap.tutorPolicy).toBe("full-coaching");
    expect(snap.brokenInvariants.map((i) => i.code).sort()).toEqual([
      "MAX_TOKENS_TRUNCATION_GUARD",
      "PAUSE_TURN_RESUME",
      "SINGLE_USER_TOOL_RESULT_BUNDLE",
      "STOP_REASON_GATE",
    ]);
    expect(snap.brokenInvariants.find((i) => i.code === "STOP_REASON_GATE")?.targetId).toBe(
      "node_stop_reason_router",
    );
    expect(snap.diffFromInitial.map((d) => d.field)).toContain("terminationMode");
    expect(snap.focusTarget).toMatchObject({ kind: "node", id: "node_stop_reason_router" });
    expect(snap.summary).toContain("stop_reason Router");
  });

  it("review mode disables Tutor coaching", () => {
    expect(engine.serializeForTutor(load("reset"), config, "review").tutorPolicy).toBe("disabled");
  });

  it("stays <= 400 tokens in the worst case (everything broken, every trace, five long-named actions)", () => {
    for (const trace of ["parallel_tools", "max_tokens", "pause_turn"] as const) {
      let state = load("broken");
      state = engine.reduce(state, { type: "setTrace", trace }, config);
      state = engine.reduce(state, { type: "setStep", stepIndex: 4 }, config);
      state = engine.reduce(
        state,
        { type: "highlight", nodeId: "node_tool_result_bundle" },
        config,
      );
      for (let i = 0; i < 8; i += 1) {
        state = engine.reduce(
          state,
          { type: "highlight", nodeId: "node_tool_result_bundle", atMs: 1_000_000 + i },
          config,
        );
      }
      const snap = engine.serializeForTutor(state, config, "lesson");
      expect(snap.recentActions.length).toBeLessThanOrEqual(5);
      expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }
  });

  it("describeForA11y names the step, stop_reason, settings status and consequence", () => {
    const text = engine.describeForA11y(load("broken"), config);
    expect(text).toContain("Step 2 of 5");
    expect(text).toContain("tool_use");
    expect(text).toMatch(/premature|aborts|exits/i);
  });
});
