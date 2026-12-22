import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import { engine } from "@/widgets/engines/prompt-output-comparator/engine";
import type { PromptOutputComparatorConfig } from "@/widgets/engines/prompt-output-comparator/schema";

const sampleConfig: PromptOutputComparatorConfig = {
  widgetId: "widget-test-prompt-comparator",
  scenarioLabel: "PR Code Review Precision",
  initialStepIndex: 0,
  baselineLabel: "Prompt A — Vague",
  candidateLabel: "Prompt B — Explicit",
  baselinePrompt:
    "Review this PR carefully.\nBe conservative and only report high-confidence bugs.",
  candidatePrompt:
    "<report>\nFlag logic bugs and contradicted comments.\n</report>\n<skip>\nSkip naming nits and unrequested refactors.\n</skip>",
  toggles: [
    {
      field: "explicitCriteria",
      label: "Explicit report/skip rules",
      description: "Replaces vague conservatism with categorical report vs skip rules.",
      healthy: true,
      targetNodeId: "node_criteria_rules",
      invariantCode: "EXPLICIT_CRITERIA",
      invariantMessage: "Prompt relies on vague conservatism instead of report/skip rules",
      promptSnippetAdded: "<skip>Skip style nits</skip>",
    },
    {
      field: "disableNoisyCategories",
      label: "Disable noisy categories",
      description: "Turns off high-false-positive comment-style checks during tuning.",
      healthy: true,
      targetNodeId: "node_category_filter",
      invariantCode: "NOISY_CATEGORY_TRIAGE",
      invariantMessage: "Noisy category remains enabled and erodes reviewer trust",
    },
    {
      field: "codeAnchoredSeverity",
      label: "Code-anchored severity tiers",
      description: "Anchors severity levels with concrete code snippets.",
      healthy: true,
      targetNodeId: "node_severity_matrix",
      invariantCode: "SEVERITY_ANCHORS",
      invariantMessage: "Severity labels lack code-anchored definitions",
    },
  ],
  evalCases: [
    {
      id: "case-null-guard",
      label: "Missing null guard on checkout",
      category: "true_positive",
      inputSummary: "Dereferences order.coupon.code without optional chaining.",
      baselineVerdict: "pass",
      baselineNote: "Caught crash risk, though severity drifted between runs.",
      fixedNote: "Caught and consistently labeled Critical with concrete anchor.",
      requiredFields: ["codeAnchoredSeverity"],
    },
    {
      id: "case-doc-nit",
      label: "Harmless local variable name",
      category: "noisy_fp",
      inputSummary: "Local counter named idx inside a 4-line loop.",
      baselineVerdict: "false_positive",
      baselineNote: "Flagged style nit despite 'be conservative' wording.",
      fixedNote: "Skipped cleanly under explicit <skip> criteria.",
      requiredFields: ["explicitCriteria"],
    },
    {
      id: "case-comment-drift",
      label: "Noisy doc-comment category",
      category: "noisy_fp",
      inputSummary: "Stylistic JSDoc phrasing difference with accurate behavior.",
      baselineVerdict: "false_positive",
      baselineNote: "High false-positive rate drove developers to mute all alerts.",
      fixedNote: "Suppressed while category rules are tuned.",
      requiredFields: ["disableNoisyCategories"],
    },
  ],
  nodes: [
    { id: "node_criteria_rules", label: "Report / Skip Rules", role: "Prompt spec" },
    { id: "node_category_filter", label: "Category Filter", role: "Noise gate" },
    { id: "node_severity_matrix", label: "Severity Matrix", role: "Classification" },
    { id: "node_eval_matrix", label: "Eval Score Matrix", role: "Verification" },
  ],
  files: [
    {
      fileId: "review-prompt.xml",
      filename: "review-prompt.xml",
      language: "xml",
      lines: [
        "<instructions>",
        "  Review the diff for concrete runtime bugs.",
        "</instructions>",
        "<skip>",
        "  Do not flag stylistic naming or harmless local patterns.",
        "</skip>",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_criteria_rules",
      title: "Inspect report/skip rules",
      summary: "Compare vague conservatism against categorical report/skip tags.",
      focusCaseId: "case-doc-nit",
    },
    {
      stepIndex: 1,
      nodeId: "node_category_filter",
      title: "Audit noisy category",
      summary: "Disable high-false-positive categories while tuning.",
      focusCaseId: "case-comment-drift",
    },
    {
      stepIndex: 2,
      nodeId: "node_severity_matrix",
      title: "Check severity anchors",
      summary: "Verify Critical/Major tiers map to concrete code examples.",
      focusCaseId: "case-null-guard",
    },
    {
      stepIndex: 3,
      nodeId: "node_eval_matrix",
      title: "Verify golden eval score",
      summary: "Confirm zero regressions across all golden cases.",
    },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      diffStyle: "split",
      toggles: {
        explicitCriteria: false,
        disableNoisyCategories: false,
        codeAnchoredSeverity: false,
      },
    },
    broken: {
      stepIndex: 0,
      diffStyle: "split",
      toggles: {
        explicitCriteria: false,
        disableNoisyCategories: false,
        codeAnchoredSeverity: false,
      },
    },
    reference_fix: {
      stepIndex: 3,
      diffStyle: "split",
      toggles: {
        explicitCriteria: true,
        disableNoisyCategories: true,
        codeAnchoredSeverity: true,
      },
    },
  },
};

const sampleGoal: BreakFixGoalSpec = {
  id: "goal-test-prompt-comparator",
  title: "Repair Prompt Precision Criteria",
  prompt: "Enable explicit rules, suppress noisy categories, and anchor severity definitions.",
  successCriteriaSummary: "All three precision levers enabled with 3/3 golden cases passing.",
  checks: [
    {
      code: "EXPLICIT_CRITERIA",
      description: "Explicit categorical report/skip rules enabled",
      field: "explicitCriteria",
      expected: true,
    },
    {
      code: "NOISY_CATEGORY_TRIAGE",
      description: "High-false-positive category disabled while tuning",
      field: "disableNoisyCategories",
      expected: true,
    },
    {
      code: "SEVERITY_ANCHORS",
      description: "Code-anchored severity tiers enabled",
      field: "codeAnchoredSeverity",
      expected: true,
    },
  ],
};

describe("prompt-output-comparator engine", () => {
  it("passes the deterministic Widget contract dry-run (<=400 tokens, Broken fails, Reference Fix passes)", () => {
    const res = runWidgetContractDryRun(engine, sampleConfig, sampleGoal);
    expect(res.errors).toEqual([]);
    expect(res.passed).toBe(true);
    for (const tokens of Object.values(res.snapshotTokens)) {
      expect(tokens).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    }
  });

  it("scores eval cases deterministically from toggles and surfaces live regressions", () => {
    const broken = engine.init(sampleConfig, "broken");
    const brokenConsequence = engine.describeConsequence(broken, sampleConfig);
    expect(brokenConsequence.status).toBe("noisy_false_positives");
    expect(brokenConsequence.passedCount).toBe(0);
    expect(brokenConsequence.falsePositiveCount).toBe(2);
    expect(brokenConsequence.healthy).toBe(false);

    const partial = engine.reduce(
      broken,
      { type: "setToggle", field: "explicitCriteria", value: true },
      sampleConfig,
    );
    expect(engine.describeConsequence(partial, sampleConfig).passedCount).toBe(1);
    expect(engine.describeConsequence(partial, sampleConfig).falsePositiveCount).toBe(1);

    const fixed = engine.init(sampleConfig, "reference_fix");
    const fixedConsequence = engine.describeConsequence(fixed, sampleConfig);
    expect(fixedConsequence.status).toBe("healthy");
    expect(fixedConsequence.passedCount).toBe(3);
    expect(fixedConsequence.falsePositiveCount).toBe(0);
    expect(fixedConsequence.healthy).toBe(true);
  });

  it("steps manually without auto-looping and keeps input state immutable", () => {
    const initial = engine.init(sampleConfig, "reset");
    const snapshot = JSON.stringify(initial);
    let state = engine.reduce(initial, { type: "play" }, sampleConfig);
    expect(state.playing).toBe(true);
    for (let i = 0; i < 6; i += 1) {
      state = engine.reduce(state, { type: "tick" }, sampleConfig);
    }
    expect(state.stepIndex).toBe(3);
    expect(state.playing).toBe(false);
    expect(JSON.stringify(initial)).toBe(snapshot);
  });

  it("applies valid Tutor commands and rejects unknown node/file/preset/patch targets cleanly", () => {
    const base = engine.init(sampleConfig, "broken");

    const hi = engine.applyTutorCommand(
      base,
      { type: "highlightNode", nodeId: "node_criteria_rules" },
      sampleConfig,
    );
    expect(hi.applied).toBe(true);
    expect(hi.nextState.focusTarget).toEqual({ kind: "node", id: "node_criteria_rules" });

    const lines = engine.applyTutorCommand(
      base,
      { type: "focusLineRange", fileId: "review-prompt.xml", startLine: 1, endLine: 3 },
      sampleConfig,
    );
    expect(lines.applied).toBe(true);

    const patch = engine.applyTutorCommand(
      base,
      { type: "applyConfigPatch", patch: { explicitCriteria: true, diffStyle: "unified" } },
      sampleConfig,
    );
    expect(patch.applied).toBe(true);
    expect(patch.nextState.toggles.explicitCriteria).toBe(true);
    expect(patch.nextState.diffStyle).toBe("unified");

    const badNode = engine.applyTutorCommand(
      base,
      { type: "highlightNode", nodeId: "missing" },
      sampleConfig,
    );
    expect(badNode.applied).toBe(false);
    expect(badNode.nextState).toBe(base);

    const badLine = engine.applyTutorCommand(
      base,
      { type: "focusLineRange", fileId: "review-prompt.xml", startLine: 1, endLine: 99 },
      sampleConfig,
    );
    expect(badLine.applied).toBe(false);
    expect(badLine.nextState).toBe(base);

    const badPatch = engine.applyTutorCommand(
      base,
      { type: "applyConfigPatch", patch: { explicitCriteria: "not-a-bool" } },
      sampleConfig,
    );
    expect(badPatch.applied).toBe(false);
    expect(badPatch.nextState).toBe(base);
  });

  it("keeps serializeForTutor <= 400 tokens even after 8 actions and long focus ranges", () => {
    let state = engine.init(sampleConfig, "broken");
    for (let i = 0; i < 8; i += 1) {
      state = engine.reduce(
        state,
        { type: "highlight", nodeId: "node_severity_matrix", atMs: i * 100 },
        sampleConfig,
      );
    }
    state = engine.reduce(
      state,
      {
        type: "focusLines",
        fileId: "review-prompt.xml",
        startLine: 1,
        endLine: 6,
        atMs: 900,
      },
      sampleConfig,
    );
    const snap = engine.serializeForTutor(state, sampleConfig, "lesson");
    expect(WidgetStateSnapshotSchema.safeParse(snap).success).toBe(true);
    expect(snap.recentActions).toHaveLength(5);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("rejects configs with missing mandatory presets or unknown toggle references", () => {
    const missingPreset = structuredClone(sampleConfig) as {
      presets: Record<string, unknown>;
    };
    delete missingPreset.presets.broken;
    expect(engine.configSchema.safeParse(missingPreset).success).toBe(false);

    const badEvalRef = structuredClone(sampleConfig);
    const firstCase = badEvalRef.evalCases[0];
    if (!firstCase) {
      throw new Error("Expected sampleConfig.evalCases[0]");
    }
    firstCase.requiredFields = ["nonexistentToggle"];
    expect(engine.configSchema.safeParse(badEvalRef).success).toBe(false);
  });
});
