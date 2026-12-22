import { describe, expect, it } from "vitest";
import {
  estimateSnapshotTokens,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import {
  engine,
  evaluateHookExitCode,
  resolvePreToolUsePrecedence,
} from "@/widgets/engines/hook-lifecycle-sandbox/engine";
import type { HookLifecycleSandboxConfig } from "@/widgets/engines/hook-lifecycle-sandbox/schema";

const SAMPLE_CONFIG: HookLifecycleSandboxConfig = {
  widgetId: "widget-test-hook-lifecycle",
  scenarioMode: "sdk-hook-lifecycle",
  scenarioLabel: "Treasury Payout Refund Policy Hooks",
  initialStepIndex: 0,
  activeSettingFields: [
    "enforcementLayer",
    "hookStage",
    "hookDecision",
    "secondaryHookDecision",
    "exitCode",
    "stdoutFormat",
    "onFailure",
    "denyRuleActive",
    "allowedToolsOnly",
    "updatedInputMode",
    "normalizeOutput",
    "handoffPayloadMode",
  ],
  activeInvariantFields: [
    "enforcementLayer",
    "hookStage",
    "hookDecision",
    "exitCode",
    "allowedToolsOnly",
    "updatedInputMode",
    "normalizeOutput",
    "handoffPayloadMode",
  ],
  sampleToolCall: {
    toolName: "issue_wire_refund",
    argsSummary: "orderId=4410, amountUsd=750, currency=USD",
    policyViolation: "Exceeds $500 single-transaction automated refund ceiling",
    rawOutputFormat: "epochSeconds=1797800000, status=202",
    normalizedOutputFormat: "isoTimestamp=2026-12-21T00:00:00Z, status=pending_approval",
  },
  nodes: [
    {
      id: "node_tool_request",
      label: "Tool Call Request",
      phase: "request",
      summary: "Agent emits tool_use for issue_wire_refund.",
    },
    {
      id: "node_pre_tool_use",
      label: "PreToolUse Hooks",
      phase: "pre_tool_use",
      summary: "Deterministic policy interception before side effects occur.",
    },
    {
      id: "node_deny_rules",
      label: "Deny Rules",
      phase: "deny_rules",
      summary: "disallowedTools and settings deny rules override hook allow.",
    },
    {
      id: "node_tool_exec",
      label: "Tool Execution",
      phase: "execution",
      summary: "Side-effecting API runs if not blocked earlier.",
    },
    {
      id: "node_post_tool_use",
      label: "PostToolUse Hook",
      phase: "post_tool_use",
      summary: "Normalizes heterogeneous outputs via updatedToolOutput.",
    },
    {
      id: "node_stop_hook",
      label: "Stop Hook",
      phase: "stop",
      summary: "Persists audit checkpoints and validates structured handoff.",
    },
  ],
  files: [
    {
      fileId: "refund-hooks.ts",
      filename: "refund-hooks.ts",
      language: "typescript",
      lines: [
        "const hooks = {",
        "  PreToolUse: [async (input) => {",
        "    if (input.tool_input.amountUsd > 500) {",
        "      return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny' } };",
        "    }",
        "    return {};",
        "  }],",
        "  PostToolUse: [async (out) => ({",
        "    hookSpecificOutput: { hookEventName: 'PostToolUse', updatedToolOutput: normalize(out) },",
        "  })],",
        "};",
      ],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_tool_request",
      title: "Model Requests $750 Refund",
      summary: "Claude calls issue_wire_refund with amountUsd=750.",
    },
    {
      stepIndex: 1,
      nodeId: "node_pre_tool_use",
      title: "Evaluate PreToolUse Hooks & Exit Codes",
      summary: "All matching hooks evaluate; most restrictive decision wins.",
    },
    {
      stepIndex: 2,
      nodeId: "node_deny_rules",
      title: "Check Deny & Permission Rules",
      summary: "Deny rules execute even if a PreToolUse hook returned allow.",
    },
    {
      stepIndex: 3,
      nodeId: "node_tool_exec",
      title: "Execute Or Block Tool Call",
      summary: "Only permitted calls reach the external API.",
    },
    {
      stepIndex: 4,
      nodeId: "node_post_tool_use",
      title: "Normalize Output Before Model Turn",
      summary: "updatedToolOutput converts epoch seconds and status codes.",
    },
    {
      stepIndex: 5,
      nodeId: "node_stop_hook",
      title: "Persist State & Structured Handoff",
      summary: "Stop hook records summary for transcript-less human reviewers.",
    },
  ],
  defaultSettings: {
    enforcementLayer: "settings_deny_and_hook",
    hookStage: "PreToolUse",
    hookDecision: "deny",
    secondaryHookDecision: "allow",
    exitCode: 0,
    stdoutFormat: "valid_json",
    onFailure: "block",
    denyRuleActive: true,
    allowedToolsOnly: false,
    updatedInputMode: "full_object",
    normalizeOutput: true,
    handoffPayloadMode: "structured_summary",
  },
  presets: {
    reset: {
      stepIndex: 0,
      enforcementLayer: "settings_deny_and_hook",
      hookStage: "PreToolUse",
      hookDecision: "deny",
      secondaryHookDecision: "allow",
      exitCode: 0,
      stdoutFormat: "valid_json",
      onFailure: "block",
      denyRuleActive: true,
      allowedToolsOnly: false,
      updatedInputMode: "full_object",
      normalizeOutput: true,
      handoffPayloadMode: "structured_summary",
    },
    broken: {
      stepIndex: 1,
      enforcementLayer: "prompt_only",
      hookStage: "PostToolUse",
      hookDecision: "allow",
      secondaryHookDecision: "none",
      exitCode: 1,
      stdoutFormat: "invalid_json",
      onFailure: "continue",
      denyRuleActive: false,
      allowedToolsOnly: true,
      updatedInputMode: "partial_delta",
      normalizeOutput: false,
      handoffPayloadMode: "bare_escalation",
    },
    reference_fix: {
      stepIndex: 5,
      enforcementLayer: "settings_deny_and_hook",
      hookStage: "PreToolUse",
      hookDecision: "deny",
      secondaryHookDecision: "allow",
      exitCode: 2,
      stdoutFormat: "valid_json",
      onFailure: "block",
      denyRuleActive: true,
      allowedToolsOnly: false,
      updatedInputMode: "full_object",
      normalizeOutput: true,
      handoffPayloadMode: "structured_summary",
    },
  },
};

const SAMPLE_GOAL = {
  id: "goal-test-hooks",
  title: "Enforce Deterministic Refund Gate",
  prompt: "Block >$500 refunds deterministically before execution and normalize outputs.",
  successCriteriaSummary: "PreToolUse hook + deny rules block; outputs normalized.",
  checks: [
    {
      code: "DETERMINISTIC_ENFORCEMENT",
      description: "Mandatory rule uses PreToolUse hook plus deny rules",
      field: "enforcementLayer",
      expected: "settings_deny_and_hook",
    },
    {
      code: "PRE_TOOL_STAGE",
      description: "Interception runs in PreToolUse, not PostToolUse",
      field: "hookStage",
      expected: "PreToolUse",
    },
    {
      code: "PRE_TOOL_DENY",
      description: "Hook returns deny for policy violations",
      field: "hookDecision",
      expected: "deny",
    },
    {
      code: "NORMALIZE_OUTPUT",
      description: "PostToolUse normalizes heterogeneous tool output",
      field: "normalizeOutput",
      expected: true,
    },
  ],
};

describe("hook-lifecycle-sandbox engine contract", () => {
  it("passes runWidgetContractDryRun within <= 400 tokens", () => {
    const dryRun = runWidgetContractDryRun(engine, SAMPLE_CONFIG, SAMPLE_GOAL);
    expect(dryRun.errors).toEqual([]);
    expect(dryRun.passed).toBe(true);
    expect(dryRun.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(dryRun.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("enforces exact multi-hook PreToolUse precedence: deny > defer > ask > allow > none", () => {
    expect(resolvePreToolUsePrecedence("allow", "deny")).toBe("deny");
    expect(resolvePreToolUsePrecedence("ask", "defer")).toBe("defer");
    expect(resolvePreToolUsePrecedence("allow", "ask")).toBe("ask");
    expect(resolvePreToolUsePrecedence("none", "allow")).toBe("allow");
    expect(resolvePreToolUsePrecedence("none", "none")).toBe("none");
  });

  it("implements the exact shell-hook exit-code matrix", () => {
    // Exit 2 blocks unconditionally even when stdout JSON says "allow".
    expect(evaluateHookExitCode(2, "valid_json", "continue", "allow")).toEqual({
      blocking: true,
      effectiveDecision: "deny",
      note: expect.stringMatching(/exit code 2/i),
    });
    // Exit 0 + invalid JSON is non-blocking (proceeds).
    expect(evaluateHookExitCode(0, "invalid_json", "continue", "deny").blocking).toBe(false);
    // Exit 1 + valid JSON: JSON fields decide (unless onFailure === "block").
    expect(evaluateHookExitCode(1, "valid_json", "continue", "ask").effectiveDecision).toBe("ask");
    // Exit 1 + invalid JSON + continue: non-blocking error!
    expect(evaluateHookExitCode(1, "invalid_json", "continue", "deny").blocking).toBe(false);
    // Exit 1 + invalid JSON + block: blocks safely.
    expect(evaluateHookExitCode(1, "invalid_json", "block", "allow").blocking).toBe(true);
  });
});

describe("hook-lifecycle-sandbox consequence readout & Tutor safety", () => {
  it("reports deny rule override even when PreToolUse hook returns allow", () => {
    let state = engine.init(SAMPLE_CONFIG, "reset");
    state = engine.reduce(
      state,
      { type: "setSetting", field: "hookDecision", value: "allow" },
      SAMPLE_CONFIG,
    );
    state = engine.reduce(
      state,
      { type: "setSetting", field: "denyRuleActive", value: true },
      SAMPLE_CONFIG,
    );
    const outcome = engine.describeConsequence(state, SAMPLE_CONFIG);
    expect(outcome.status).toBe("blocked_by_deny_rule");
    expect(outcome.sideEffectExecuted).toBe(false);
  });

  it("flags prompt-only enforcement, PostToolUse misuse, allowedTools trap, and partial updatedInput", () => {
    const base = engine.init(SAMPLE_CONFIG, "reset");

    const promptOnly = engine.reduce(
      base,
      { type: "setSetting", field: "enforcementLayer", value: "prompt_only" },
      SAMPLE_CONFIG,
    );
    expect(engine.describeConsequence(promptOnly, SAMPLE_CONFIG).status).toBe(
      "probabilistic_bypass",
    );
    expect(engine.describeConsequence(promptOnly, SAMPLE_CONFIG).sideEffectExecuted).toBe(true);

    const postMisuse = engine.reduce(
      base,
      { type: "setSetting", field: "hookStage", value: "PostToolUse" },
      SAMPLE_CONFIG,
    );
    expect(engine.describeConsequence(postMisuse, SAMPLE_CONFIG).status).toBe("side_effect_leaked");

    const allowedTrap = engine.reduce(
      { ...base, settings: { ...base.settings, denyRuleActive: false, hookDecision: "none" } },
      { type: "setSetting", field: "allowedToolsOnly", value: true },
      SAMPLE_CONFIG,
    );
    expect(engine.describeConsequence(allowedTrap, SAMPLE_CONFIG).status).toBe(
      "allowed_tools_trap",
    );

    const partialInput = engine.reduce(
      base,
      { type: "setSetting", field: "updatedInputMode", value: "partial_delta" },
      SAMPLE_CONFIG,
    );
    expect(engine.describeConsequence(partialInput, SAMPLE_CONFIG).status).toBe(
      "updated_input_truncated",
    );
  });

  it("rejects invalid Tutor commands without mutation and caps snapshots at 400 tokens", () => {
    let state = engine.init(SAMPLE_CONFIG, "broken");
    const frozen = JSON.stringify(state);
    const bad = engine.applyTutorCommand(
      state,
      { type: "applyConfigPatch", patch: { exitCode: 99 } },
      SAMPLE_CONFIG,
    );
    expect(bad.applied).toBe(false);
    expect(JSON.stringify(bad.nextState)).toBe(frozen);

    for (let i = 0; i < 8; i += 1) {
      state = engine.reduce(
        state,
        { type: "highlight", nodeId: "node_pre_tool_use", atMs: 1_000_000 + i },
        SAMPLE_CONFIG,
      );
    }
    const snap = engine.serializeForTutor(state, SAMPLE_CONFIG, "lesson");
    expect(WidgetStateSnapshotSchema.parse(snap)).toEqual(snap);
    expect(snap.recentActions.length).toBeLessThanOrEqual(5);
    expect(estimateSnapshotTokens(snap)).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(engine.serializeForTutor(state, SAMPLE_CONFIG, "review").tutorPolicy).toBe("disabled");
    expect(engine.describeForA11y(state, SAMPLE_CONFIG)).toMatch(/Step 2 of 6/i);
  });
});
