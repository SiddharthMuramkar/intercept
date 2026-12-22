// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import { engine } from "@/widgets/engines/prompt-output-comparator/engine";
import type { PromptOutputComparatorConfig } from "@/widgets/engines/prompt-output-comparator/schema";
import { PromptOutputComparatorView } from "@/widgets/engines/prompt-output-comparator/view";

vi.mock("@/widgets/engines/prompt-output-comparator/pierre-diff-client", () => ({
  default: ({
    oldName,
    newName,
    diffStyle,
  }: {
    oldName: string;
    newName: string;
    diffStyle: string;
  }) => (
    <div data-testid="mocked-pierre-diff">
      {oldName} vs {newName} ({diffStyle})
    </div>
  ),
}));

const config: PromptOutputComparatorConfig = {
  widgetId: "widget-ui-comparator",
  scenarioLabel: "UI Test",
  initialStepIndex: 0,
  baselineLabel: "Baseline",
  candidateLabel: "Refined",
  baselinePrompt: "Be conservative.",
  candidatePrompt: "<report>Bugs</report>\n<skip>Style</skip>",
  toggles: [
    {
      field: "explicitCriteria",
      label: "Explicit rules",
      description: "Define report vs skip criteria.",
      healthy: true,
      targetNodeId: "node_rules",
      invariantCode: "EXPLICIT_CRITERIA",
      invariantMessage: "Missing explicit rules",
    },
  ],
  evalCases: [
    {
      id: "c1",
      label: "Style nit",
      category: "noisy_fp",
      inputSummary: "Local variable rename",
      baselineVerdict: "false_positive",
      baselineNote: "False positive raised.",
      fixedNote: "Skipped cleanly.",
      requiredFields: ["explicitCriteria"],
    },
    {
      id: "c2",
      label: "Real crash",
      category: "true_positive",
      inputSummary: "Null dereference",
      baselineVerdict: "pass",
      baselineNote: "Noisy output drowned signal.",
      fixedNote: "Reported cleanly.",
      requiredFields: ["explicitCriteria"],
    },
  ],
  nodes: [
    { id: "node_rules", label: "Rules", role: "Spec" },
    { id: "node_eval", label: "Eval", role: "Score" },
  ],
  files: [
    { fileId: "p.xml", filename: "p.xml", language: "xml", lines: ["<report>", "</report>"] },
  ],
  steps: [
    { stepIndex: 0, nodeId: "node_rules", title: "Step 1", summary: "Inspect rules." },
    { stepIndex: 1, nodeId: "node_eval", title: "Step 2", summary: "Verify eval." },
  ],
  presets: {
    reset: { stepIndex: 0, diffStyle: "split", toggles: { explicitCriteria: false } },
    broken: { stepIndex: 0, diffStyle: "split", toggles: { explicitCriteria: false } },
    reference_fix: { stepIndex: 1, diffStyle: "unified", toggles: { explicitCriteria: true } },
  },
};

const goalSpec: BreakFixGoalSpec = {
  id: "goal-ui-comp",
  title: "Fix prompt criteria",
  prompt: "Enable explicit rules.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    {
      code: "EXPLICIT_CRITERIA",
      description: "Enable explicit report/skip rules",
      field: "explicitCriteria",
      expected: true,
    },
  ],
};

describe("PromptOutputComparatorView", () => {
  it("transitions Break/Fix from failing to passing across presets and manual toggles", async () => {
    const store = createLessonStore({
      lessonId: "lesson-4-1",
      engine,
      engineConfig: config,
      goalSpec,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <PromptOutputComparatorView
          config={config}
          title="Prompt Output Comparator"
          simplerViewSummary="Simple view."
          presets={[
            { id: "reset", label: "Reset", description: "Reset state" },
            { id: "broken", label: "Load Broken State", description: "Broken state" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fixed state" },
          ]}
          goalSpec={goalSpec}
          skipToTestHref="/learn/lesson-4-1/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("comparator-consequence")).toHaveAttribute(
      "data-status",
      "noisy_false_positives",
    );

    fireEvent.click(screen.getByTestId("toggle-explicitCriteria"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("comparator-consequence")).toHaveAttribute("data-status", "healthy");

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(await screen.findByTestId("mocked-pierre-diff")).toHaveTextContent(
      "Baseline vs Refined (unified)",
    );
  });
});
