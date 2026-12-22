// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import { engine } from "@/widgets/engines/batch-vs-realtime-calculator/engine";
import type { BatchVsRealtimeConfig } from "@/widgets/engines/batch-vs-realtime-calculator/schema";
import { BatchVsRealtimeCalculatorView } from "@/widgets/engines/batch-vs-realtime-calculator/view";

const config: BatchVsRealtimeConfig = {
  widgetId: "widget-ui-batch",
  scenarioLabel: "UI Batch Test",
  initialStepIndex: 0,
  slaWindowHours: 36,
  retryBufferHours: 4,
  nodes: [
    { id: "n_lane", label: "Lane" },
    { id: "n_sla", label: "SLA" },
  ],
  files: [{ fileId: "b.ts", filename: "b.ts", language: "typescript", lines: ["// batch"] }],
  steps: [
    { stepIndex: 0, nodeId: "n_lane", title: "Route", summary: "Pick lanes." },
    { stepIndex: 1, nodeId: "n_sla", title: "SLA", summary: "Check headroom." },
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
      stepIndex: 1,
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

const goalSpec: BreakFixGoalSpec = {
  id: "goal-ui-batch",
  title: "Fix batch lanes",
  prompt: "Route blocking work to sync and async bulk to batch.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    {
      code: "SYNC_PREMERGE",
      description: "Sync pre-merge",
      field: "preMergeLane",
      expected: "sync",
    },
    {
      code: "BATCH_OVERNIGHT",
      description: "Batch overnight",
      field: "overnightLane",
      expected: "batch",
    },
  ],
};

describe("BatchVsRealtimeCalculatorView", () => {
  it("switches lanes and verifies Broken -> Reference Fix transitions with zero §17 pricing controls", () => {
    const store = createLessonStore({
      lessonId: "lesson-4-5",
      engine,
      engineConfig: config,
      goalSpec,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <BatchVsRealtimeCalculatorView
          config={config}
          title="Batch vs. Realtime Calculator"
          simplerViewSummary="Simple view."
          presets={[
            { id: "reset", label: "Reset", description: "Reset" },
            { id: "broken", label: "Load Broken State", description: "Broken" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fix" },
          ]}
          goalSpec={goalSpec}
          skipToTestHref="/learn/lesson-4-5/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("batch-consequence")).toHaveAttribute(
      "data-status",
      "sync_for_async_waste",
    );
    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("batch-consequence")).toHaveAttribute(
      "data-status",
      "blocking_sla_violation",
    );

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("batch-consequence")).toHaveAttribute("data-status", "healthy");
    expect(screen.getByTestId("batch-vs-realtime-calculator").textContent).not.toMatch(
      /\$\/MTok|cache_control|ttl:\s*["']1h["']|ITPM|OTPM/i,
    );
  });
});
