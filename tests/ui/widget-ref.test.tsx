// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { WidgetRef } from "@/features/lesson/components/widget-ref";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import { engine as orchEngine } from "@/widgets/engines/orchestration-graph-lab/engine";
import type { OrchestrationGraphLabConfig } from "@/widgets/engines/orchestration-graph-lab/schema";

afterEach(() => cleanup());

const CONFIG: OrchestrationGraphLabConfig = {
  widgetId: "widget-ui-ref-test",
  scenarioMode: "coordinator-fanout",
  scenarioLabel: "Ref Test",
  rankdir: "TB",
  initialStepIndex: 0,
  activeSettingFields: ["fanoutMode", "contextHandoff", "coordinatorIncludesTask"],
  activeInvariantFields: ["fanoutMode", "contextHandoff", "coordinatorIncludesTask"],
  nodes: [
    {
      id: "node_coord",
      label: "Coordinator",
      role: "coordinator",
      summary: "Splits work.",
      contextScope: "Full plan",
      tools: ["Task"],
    },
    {
      id: "node_sub",
      label: "Subagent",
      role: "subagent",
      summary: "Isolated lookup.",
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
      fileId: "orch.ts",
      filename: "orch.ts",
      language: "typescript",
      lines: ["line1", "line2", "line3"],
    },
  ],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_coord",
      title: "Start",
      summary: "Step 0",
      activeEdgeIds: [],
    },
    {
      stepIndex: 1,
      nodeId: "node_sub",
      title: "Fan-out",
      summary: "Step 1",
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

const GOAL = {
  id: "goal-ref-test",
  title: "Goal",
  prompt: "Prompt",
  successCriteriaSummary: "All checks pass.",
  checks: [
    {
      code: "TASK_TOOL_ALLOWED",
      description: "Include Task",
      field: "coordinatorIncludesTask",
      expected: true,
    },
  ],
};

describe("WidgetRef active pill state", () => {
  it("marks lines, step, and preset pills data-active='true' when focused", () => {
    const store = createLessonStore({
      lessonId: "lesson-1-2",
      engine: orchEngine,
      engineConfig: CONFIG,
      goalSpec: GOAL,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <WidgetRef kind="lines" fileId="orch.ts" startLine={1} endLine={2}>
          lines
        </WidgetRef>
        <WidgetRef kind="step" stepIndex={1}>
          step
        </WidgetRef>
        <WidgetRef kind="preset" presetId="broken">
          preset
        </WidgetRef>
      </LessonStoreProvider>,
    );

    const linesBtn = screen.getByTestId("widget-ref-lines-orch.ts:1-2");
    const stepBtn = screen.getByTestId("widget-ref-step-1");
    const presetBtn = screen.getByTestId("widget-ref-preset-broken");

    fireEvent.click(linesBtn);
    expect(linesBtn).toHaveAttribute("data-active", "true");

    fireEvent.click(stepBtn);
    expect(stepBtn).toHaveAttribute("data-active", "true");

    fireEvent.click(presetBtn);
    expect(presetBtn).toHaveAttribute("data-active", "true");
  });
});
