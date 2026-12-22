import { describe, expect, it } from "vitest";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { computeContextMetrics, engine } from "@/widgets/engines/context-window-budgeter/engine";
import type { ContextWindowBudgeterConfig } from "@/widgets/engines/context-window-budgeter/schema";
import { createWidgetRuntime, runTutorCommand, undoLastTutorCommand } from "@/widgets/runtime";

const CONVERSATION_CONFIG: ContextWindowBudgeterConfig = {
  widgetId: "widget-test-5-1",
  variant: "conversation",
  title: "Support Resolution Context Budget",
  windowBudgetTokens: 100_000,
  systemPromptTokens: 2_500,
  avgToolSchemaTokens: 600,
  rawToolOutputTokensPerCall: 5_000,
  trimmedToolOutputTokensPerCall: 500,
  historyTokensPerTurn: 1_500,
  retrievalTokensPerTurn: 2_500,
  caseFactsTokens: 600,
  steps: [
    {
      index: 0,
      turnNumber: 1,
      label: "Turn 1 — Intake",
      description: "Customer reports delayed cold-chain container CLD-9021 ($42,800 claim).",
      toolCallsSoFar: 1,
      retrievedDocsSoFar: 1,
      summarizationPasses: 0,
    },
    {
      index: 1,
      turnNumber: 6,
      label: "Turn 6 — Multi-tool lookup",
      description: "Multiple verbose manifest and telemetry payloads enter the context window.",
      toolCallsSoFar: 8,
      retrievedDocsSoFar: 6,
      summarizationPasses: 1,
    },
    {
      index: 2,
      turnNumber: 14,
      label: "Turn 14 — Long-horizon resolution",
      description: "History exceeds 14 turns; progressive summarization softens unpinned values.",
      toolCallsSoFar: 16,
      retrievedDocsSoFar: 12,
      summarizationPasses: 3,
    },
  ],
  trackedFacts: [
    {
      id: "fact_container",
      label: "Container ID",
      exactValue: "CLD-9021",
      softenedValue: "a refrigerated container",
      introducedAtTurn: 1,
    },
    {
      id: "fact_amount",
      label: "Claim Amount",
      exactValue: "$42,800",
      softenedValue: "around forty thousand dollars",
      introducedAtTurn: 1,
    },
  ],
  files: [
    {
      fileId: "context-manager.ts",
      filename: "context-manager.ts",
      language: "typescript",
      lines: [
        "const pinnedFacts = extractCaseFacts(session);",
        "const trimmed = pickFields(rawToolOutput, ['containerId', 'tempBreachAt', 'status']);",
        "const windowTurns = sliceRecentTurns(history, MAX_WINDOW_TURNS);",
        "return { system, tools: scopedTools, summaryFirst: true, pinnedFacts, windowTurns };",
      ],
    },
  ],
  presets: {
    reset: {
      label: "Reset",
      description: "Healthy baseline at Turn 1.",
      stepIndex: 0,
      controls: {
        registeredToolCount: 8,
        pinCaseFacts: true,
        trimToolOutputs: true,
        slidingWindowEnabled: true,
        slidingWindowTurns: 6,
        summaryFirstHeaders: true,
        subagentIsolation: true,
        scratchpadEnabled: false,
        phaseSummaryEnabled: false,
        crashRecoveryManifest: false,
        compactApplied: false,
      },
    },
    broken: {
      label: "Load Broken State",
      description: "Bloated tools, raw outputs, no sliding window, no pinned facts.",
      stepIndex: 2,
      controls: {
        registeredToolCount: 60,
        pinCaseFacts: false,
        trimToolOutputs: false,
        slidingWindowEnabled: false,
        slidingWindowTurns: 20,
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
      description: "Scoped tools, pinned facts, trimmed outputs, sliding window, summary first.",
      stepIndex: 2,
      controls: {
        registeredToolCount: 8,
        pinCaseFacts: true,
        trimToolOutputs: true,
        slidingWindowEnabled: true,
        slidingWindowTurns: 6,
        summaryFirstHeaders: true,
        subagentIsolation: true,
        scratchpadEnabled: false,
        phaseSummaryEnabled: false,
        crashRecoveryManifest: false,
        compactApplied: false,
      },
    },
  },
  runtimeNotes: [],
};

const CONVERSATION_GOAL = {
  id: "goal-test-5-1",
  title: "Keep Long Conversation Context Accurate & Bounded",
  prompt:
    "Repair the bloated context pipeline so exact transactional facts survive summarization, tool-definition overhead and raw outputs stay bounded, sliding windows trim old turns/retrievals, and key findings sit at the front.",
  successCriteriaSummary:
    "Pinned case facts enabled, tool outputs trimmed, sliding window enabled (<= 8 turns), scoped tools (<= 15), and summary-first headers enabled.",
  checks: [
    {
      code: "PIN_CASE_FACTS",
      description: "Exact IDs and dollar amounts stay pinned outside summarized history",
      field: "pinCaseFacts",
      expected: true,
    },
    {
      code: "TRIM_TOOL_OUTPUTS",
      description: "Verbose tool outputs are trimmed to essential fields",
      field: "trimToolOutputs",
      expected: true,
    },
    {
      code: "SLIDING_WINDOW",
      description: "Sliding window bounds conversation history and retrieved results",
      field: "slidingWindowEnabled",
      expected: true,
    },
    {
      code: "SUMMARY_FIRST",
      description: "Key findings summary is placed at the start with explicit headers",
      field: "summaryFirstHeaders",
      expected: true,
    },
    {
      code: "BOUND_TOOL_DEFINITIONS",
      description: "Registered tool definitions remain scoped (<= 15 tools)",
      field: "registeredToolCount",
      expected: 15,
    },
  ],
};

describe("context-window-budgeter — Slice 1: contract dry-run", () => {
  it("passes runWidgetContractDryRun with bounded <=400-token snapshots and valid Break/Fix transitions", () => {
    expect(engine.kind).toBe("context-window-budgeter");
    const dryRun = runWidgetContractDryRun(engine, CONVERSATION_CONFIG, CONVERSATION_GOAL);
    expect(dryRun.errors).toEqual([]);
    expect(dryRun.passed).toBe(true);
    expect(dryRun.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);

    const resetState = engine.init(CONVERSATION_CONFIG, "reset");
    const snap = engine.serializeForTutor(resetState, CONVERSATION_CONFIG, "lesson");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });
});

const CODEBASE_CONFIG: ContextWindowBudgeterConfig = {
  ...CONVERSATION_CONFIG,
  widgetId: "widget-test-5-4",
  variant: "codebase",
  title: "Large Codebase Exploration Context",
  presets: {
    reset: {
      label: "Reset",
      description: "Start of codebase audit.",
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
      description: "Single bloated session with no isolation, scratchpad, manifest, or /compact.",
      stepIndex: 2,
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
      description: "Subagent isolation + scratchpad + phase summary + manifest + /compact.",
      stepIndex: 2,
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
};

const CODEBASE_GOAL = {
  id: "goal-test-5-4",
  title: "Eliminate Long-Session Codebase Drift",
  prompt: "Isolate discovery, persist scratchpad/phase summaries/manifests, and run /compact.",
  successCriteriaSummary: "All 5 codebase context safeguards active.",
  checks: [
    {
      code: "SUBAGENT_ISOLATION",
      description: "Isolate verbose exploration in subagents",
      field: "subagentIsolation",
      expected: true,
    },
    {
      code: "SCRATCHPAD",
      description: "Persist discoveries in a scratchpad file",
      field: "scratchpadEnabled",
      expected: true,
    },
    {
      code: "PHASE_SUMMARY",
      description: "Emit concise phase summaries across boundaries",
      field: "phaseSummaryEnabled",
      expected: true,
    },
    {
      code: "MANIFEST",
      description: "Export crash-recovery manifests",
      field: "crashRecoveryManifest",
      expected: true,
    },
    {
      code: "COMPACT",
      description: "Apply /compact during extended exploration",
      field: "compactApplied",
      expected: true,
    },
  ],
};

describe("context-window-budgeter — Slices 2 & 3: math, variants, playback & Tutor commands", () => {
  it("models v1.2 tool-definition overhead, sliding windows, lost-in-the-middle recall, and exact fact pinning", () => {
    const base = engine.init(CONVERSATION_CONFIG, "reference_fix");
    const baseMetrics = computeContextMetrics(base, CONVERSATION_CONFIG);

    // Increasing registered tools from 8 -> 60 adds (60 - 8) * 600 = 31,200 exact tokens.
    const bloatedTools = engine.reduce(
      base,
      { type: "setControl", field: "registeredToolCount", value: 60 },
      CONVERSATION_CONFIG,
    );
    const bloatedToolsMetrics = computeContextMetrics(bloatedTools, CONVERSATION_CONFIG);
    expect(bloatedToolsMetrics.toolDefsTokens - baseMetrics.toolDefsTokens).toBe(31_200);

    // Disabling sliding window expands Turn 14 active history from 6 -> 14 turns (+8 * 1500 = +12,000 history tokens).
    const noWindow = engine.reduce(
      base,
      { type: "setControl", field: "slidingWindowEnabled", value: false },
      CONVERSATION_CONFIG,
    );
    const noWindowMetrics = computeContextMetrics(noWindow, CONVERSATION_CONFIG);
    expect(noWindowMetrics.activeHistoryTurns).toBe(14);
    expect(noWindowMetrics.historyTokens - baseMetrics.historyTokens).toBe(12_000);
    expect(noWindowMetrics.retrievedTokens).toBeGreaterThan(baseMetrics.retrievedTokens);

    // Unpinning case facts softens exact container ID and amount after summarization passes.
    const unpinned = engine.reduce(
      base,
      { type: "setControl", field: "pinCaseFacts", value: false },
      CONVERSATION_CONFIG,
    );
    const unpinnedMetrics = computeContextMetrics(unpinned, CONVERSATION_CONFIG);
    expect(unpinnedMetrics.factIntegrityPct).toBe(0);
    expect(unpinnedMetrics.factItems[0]?.renderedValue).toBe("a refrigerated container");
    expect(baseMetrics.factItems[0]?.renderedValue).toBe("CLD-9021");

    // Removing summary-first headers triggers lost-in-the-middle recall drop.
    const buried = engine.reduce(
      base,
      { type: "setControl", field: "summaryFirstHeaders", value: false },
      CONVERSATION_CONFIG,
    );
    expect(computeContextMetrics(buried, CONVERSATION_CONFIG).middleRecallPct).toBeLessThan(
      baseMetrics.middleRecallPct,
    );
  });

  it("handles codebase variant safeguards and passes contract dry-run", () => {
    const dryRun = runWidgetContractDryRun(engine, CODEBASE_CONFIG, CODEBASE_GOAL);
    expect(dryRun.errors).toEqual([]);
    expect(dryRun.passed).toBe(true);

    const brokenMetrics = computeContextMetrics(
      engine.init(CODEBASE_CONFIG, "broken"),
      CODEBASE_CONFIG,
    );
    expect(brokenMetrics.typicalPatternsDriftRisk).toBe("high");
    expect(brokenMetrics.crashRecoverable).toBe(false);

    const fixMetrics = computeContextMetrics(
      engine.init(CODEBASE_CONFIG, "reference_fix"),
      CODEBASE_CONFIG,
    );
    expect(fixMetrics.typicalPatternsDriftRisk).toBe("low");
    expect(fixMetrics.crashRecoverable).toBe(true);
    expect(fixMetrics.totalTokens).toBeLessThan(brokenMetrics.totalTokens);
  });

  it("advances manual playback strictly forward, stops at final step, and never loops", () => {
    let state = engine.init(CONVERSATION_CONFIG, "reset");
    expect(state.stepIndex).toBe(0);
    state = engine.reduce(state, { type: "play" }, CONVERSATION_CONFIG);
    expect(state.playing).toBe(true);
    state = engine.reduce(state, { type: "tick" }, CONVERSATION_CONFIG);
    expect(state.stepIndex).toBe(1);
    state = engine.reduce(state, { type: "tick" }, CONVERSATION_CONFIG);
    expect(state.stepIndex).toBe(2);
    expect(state.playing).toBe(false);
    state = engine.reduce(state, { type: "prev" }, CONVERSATION_CONFIG);
    expect(state.stepIndex).toBe(1);
    state = engine.reduce(state, { type: "reset" }, CONVERSATION_CONFIG);
    expect(state.stepIndex).toBe(0);
  });

  it("supports undoable Tutor commands and atomically rejects unknown or out-of-range patches", () => {
    const rt0 = createWidgetRuntime(engine, CONVERSATION_CONFIG, "lesson", "broken");
    const patched = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      rt0,
      { type: "applyConfigPatch", patch: { pinCaseFacts: true, registeredToolCount: 8 } },
      100,
    );
    expect(patched.result.applied).toBe(true);
    expect(patched.runtime.widget.controls.pinCaseFacts).toBe(true);
    expect(patched.runtime.widget.controls.registeredToolCount).toBe(8);
    expect(patched.runtime.toast?.attribution).toBe("Tutor");

    const undone = undoLastTutorCommand(patched.runtime);
    expect(undone.widget.controls.pinCaseFacts).toBe(false);
    expect(undone.widget.controls.registeredToolCount).toBe(60);

    // Mixed valid + invalid patch must reject atomically without partial mutation.
    const badPatch = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      rt0,
      { type: "applyConfigPatch", patch: { pinCaseFacts: true, bogusFlag: true } },
      200,
    );
    expect(badPatch.result.applied).toBe(false);
    expect(badPatch.runtime.widget).toEqual(rt0.widget);

    // Out-of-range numeric patch must reject cleanly.
    const badRange = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      rt0,
      { type: "applyConfigPatch", patch: { slidingWindowTurns: 99 } },
      250,
    );
    expect(badRange.result.applied).toBe(false);
    expect(badRange.runtime.widget).toEqual(rt0.widget);

    // Highlight node, focus lines, simpler view, and review-mode block.
    const focused = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      rt0,
      { type: "focusLineRange", fileId: "context-manager.ts", startLine: 1, endLine: 2 },
      300,
    );
    expect(focused.result.applied).toBe(true);
    expect(focused.runtime.widget.focusTarget).toEqual({
      kind: "lines",
      id: "context-manager.ts:1-2",
    });

    const outOfBounds = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      rt0,
      { type: "focusLineRange", fileId: "context-manager.ts", startLine: 1, endLine: 99 },
      310,
    );
    expect(outOfBounds.result.applied).toBe(false);

    const reviewRt = createWidgetRuntime(engine, CONVERSATION_CONFIG, "review", "broken");
    const blocked = runTutorCommand(
      engine,
      CONVERSATION_CONFIG,
      reviewRt,
      { type: "loadPreset", presetId: "reference_fix" },
      400,
    );
    expect(blocked.result.applied).toBe(false);
    expect(engine.describeForA11y(rt0.widget, CONVERSATION_CONFIG).length).toBeGreaterThan(20);
  });
});
