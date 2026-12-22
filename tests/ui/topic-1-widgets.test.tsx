// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import { engine as hookEngine } from "@/widgets/engines/hook-lifecycle-sandbox/engine";
import type { HookLifecycleSandboxConfig } from "@/widgets/engines/hook-lifecycle-sandbox/schema";
import { HookLifecycleSandboxView } from "@/widgets/engines/hook-lifecycle-sandbox/view";
import { engine as orchEngine } from "@/widgets/engines/orchestration-graph-lab/engine";
import type { OrchestrationGraphLabConfig } from "@/widgets/engines/orchestration-graph-lab/schema";
import { OrchestrationGraphLabView } from "@/widgets/engines/orchestration-graph-lab/view";

afterEach(() => cleanup());

const ORCH_CONFIG: OrchestrationGraphLabConfig = {
  widgetId: "widget-ui-orch",
  scenarioMode: "coordinator-fanout",
  scenarioLabel: "UI Test Fan-Out",
  rankdir: "TB",
  initialStepIndex: 0,
  activeSettingFields: ["fanoutMode", "contextHandoff", "coordinatorIncludesTask"],
  activeInvariantFields: ["fanoutMode", "contextHandoff", "coordinatorIncludesTask"],
  nodes: [
    {
      id: "node_coord",
      label: "Coordinator",
      role: "coordinator",
      summary: "Splits work across subagents.",
      contextScope: "Full plan",
      tools: ["Task"],
    },
    {
      id: "node_sub",
      label: "Research Subagent",
      role: "subagent",
      summary: "Runs isolated lookup.",
      contextScope: "Isolated",
      tools: ["search"],
      isIsolated: true,
    },
  ],
  edges: [
    {
      id: "e1",
      source: "node_coord",
      target: "node_sub",
      label: "Task",
      kind: "task_spawn",
    },
  ],
  files: [
    {
      fileId: "coord.ts",
      filename: "coord.ts",
      language: "typescript",
      lines: ["allowedTools: ['Task']"],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_coord",
      title: "Plan Tracks",
      summary: "Decompose request.",
      activeEdgeIds: [],
    },
    {
      stepIndex: 1,
      nodeId: "node_sub",
      title: "Spawn Subagent",
      summary: "Pass explicit brief.",
      activeEdgeIds: ["e1"],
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
    reset: { stepIndex: 0 },
    broken: {
      stepIndex: 1,
      fanoutMode: "sequential_turns",
      contextHandoff: "assume_inherited",
      coordinatorIncludesTask: false,
    },
    reference_fix: {
      stepIndex: 1,
      fanoutMode: "parallel_single_turn",
      contextHandoff: "explicit_structured",
      coordinatorIncludesTask: true,
    },
  },
};

const ORCH_GOAL = {
  id: "goal-ui-orch",
  title: "Repair Fan-Out",
  prompt: "Enable Task and explicit context passing.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    {
      code: "TASK_TOOL_ALLOWED",
      description: "Include Task in allowedTools",
      field: "coordinatorIncludesTask",
      expected: true,
    },
    {
      code: "EXPLICIT_CONTEXT_HANDOFF",
      description: "Pass explicit context",
      field: "contextHandoff",
      expected: "explicit_structured",
    },
  ],
};

const HOOK_CONFIG: HookLifecycleSandboxConfig = {
  widgetId: "widget-ui-hook",
  scenarioMode: "sdk-hook-lifecycle",
  scenarioLabel: "UI Test Hooks",
  initialStepIndex: 0,
  activeSettingFields: [
    "enforcementLayer",
    "hookStage",
    "hookDecision",
    "exitCode",
    "denyRuleActive",
  ],
  activeInvariantFields: ["enforcementLayer", "hookStage", "hookDecision", "exitCode"],
  sampleToolCall: {
    toolName: "issue_refund",
    argsSummary: "amountUsd=750",
    policyViolation: "Above $500 limit",
    rawOutputFormat: "epoch=123",
    normalizedOutputFormat: "iso=2026-12-21",
  },
  nodes: [
    {
      id: "node_pre",
      label: "PreToolUse",
      phase: "pre_tool_use",
      summary: "Intercept before call runs.",
    },
    {
      id: "node_post",
      label: "PostToolUse",
      phase: "post_tool_use",
      summary: "Normalize output after call.",
    },
  ],
  files: [
    {
      fileId: "hook.ts",
      filename: "hook.ts",
      language: "typescript",
      lines: ["permissionDecision: 'deny'"],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_pre",
      title: "Inspect Tool Call",
      summary: "Check refund limit.",
    },
    {
      stepIndex: 1,
      nodeId: "node_post",
      title: "Normalize Output",
      summary: "Return structured result.",
    },
  ],
  defaultSettings: {
    enforcementLayer: "settings_deny_and_hook",
    hookStage: "PreToolUse",
    hookDecision: "deny",
    secondaryHookDecision: "none",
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
    reset: { stepIndex: 0 },
    broken: {
      stepIndex: 1,
      enforcementLayer: "prompt_only",
      hookStage: "PostToolUse",
      hookDecision: "allow",
      exitCode: 1,
      stdoutFormat: "invalid_json",
      onFailure: "continue",
      denyRuleActive: false,
    },
    reference_fix: {
      stepIndex: 1,
      enforcementLayer: "settings_deny_and_hook",
      hookStage: "PreToolUse",
      hookDecision: "deny",
      exitCode: 2,
      stdoutFormat: "valid_json",
      onFailure: "block",
      denyRuleActive: true,
    },
  },
};

const HOOK_GOAL = {
  id: "goal-ui-hook",
  title: "Enforce PreToolUse Gate",
  prompt: "Switch to PreToolUse hook denying violations.",
  successCriteriaSummary: "Deterministic deny active.",
  checks: [
    {
      code: "PRE_TOOL_STAGE",
      description: "Run check in PreToolUse",
      field: "hookStage",
      expected: "PreToolUse",
    },
    {
      code: "PRE_TOOL_DENY",
      description: "Return deny decision",
      field: "hookDecision",
      expected: "deny",
    },
  ],
};

const PRESETS = [
  { id: "reset", label: "Reset", description: "Baseline" },
  { id: "broken", label: "Load Broken State", description: "Broken" },
  { id: "reference_fix", label: "Load Reference Fix", description: "Fixed" },
];

describe("Topic 1 Widget views inside LessonStoreProvider", () => {
  it("OrchestrationGraphLabView supports stepping, node highlight, Break/Fix, and instant Simpler View", () => {
    const store = createLessonStore({
      lessonId: "lesson-1-2",
      engine: orchEngine,
      engineConfig: ORCH_CONFIG,
      goalSpec: ORCH_GOAL,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <OrchestrationGraphLabView
          config={ORCH_CONFIG}
          title="UI Test Fan-Out"
          simplerViewSummary="Plain orchestration summary."
          presets={PRESETS}
          goalSpec={ORCH_GOAL}
          skipToTestHref="/learn/lesson-1-2/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("widget-full")).toBeInTheDocument();
    expect(screen.getByTestId("step-counter")).toHaveTextContent("1 / 2");

    fireEvent.click(screen.getByTestId("step-next"));
    expect(screen.getByTestId("step-counter")).toHaveTextContent("2 / 2");

    fireEvent.click(screen.getByTestId("node-node_sub"));
    expect(screen.getByTestId("node-node_sub")).toHaveAttribute("data-highlighted", "true");

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "missing_spawn_tool",
    );

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");

    act(() => {
      store.getState().tapDontUnderstand();
    });
    expect(screen.getByTestId("widget-simplified")).toBeInTheDocument();
    expect(screen.getByText("Plain orchestration summary.")).toBeInTheDocument();
  });

  it("HookLifecycleSandboxView updates live consequence readout, precedence trace, and Break/Fix checks", () => {
    const store = createLessonStore({
      lessonId: "lesson-1-5",
      engine: hookEngine,
      engineConfig: HOOK_CONFIG,
      goalSpec: HOOK_GOAL,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <HookLifecycleSandboxView
          config={HOOK_CONFIG}
          title="UI Test Hooks"
          simplerViewSummary="Plain hook summary."
          presets={PRESETS}
          goalSpec={HOOK_GOAL}
          skipToTestHref="/learn/lesson-1-5/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("widget-full")).toBeInTheDocument();
    expect(screen.getByTestId("precedence-trace")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "probabilistic_bypass",
    );

    fireEvent.change(screen.getByTestId("setting-enforcementLayer"), {
      target: { value: "settings_deny_and_hook" },
    });
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "side_effect_leaked",
    );

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("breakfix-status")).toHaveTextContent("Break/Fix checks passed");
    expect(screen.getByTestId("consequence-readout")).toHaveAttribute(
      "data-status",
      "blocked_deterministically",
    );
  });
});
