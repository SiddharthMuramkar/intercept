// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import { engine } from "@/widgets/engines/schema-retry-pipeline/engine";
import type { SchemaRetryPipelineConfig } from "@/widgets/engines/schema-retry-pipeline/schema";
import { SchemaRetryPipelineView } from "@/widgets/engines/schema-retry-pipeline/view";

const config: SchemaRetryPipelineConfig = {
  widgetId: "widget-ui-schema",
  scenarioLabel: "UI Schema Test",
  initialStepIndex: 0,
  initialDocId: "sparse",
  nodes: [
    { id: "n_doc", label: "Doc" },
    { id: "n_ext", label: "Extract" },
    { id: "n_gate", label: "Gate" },
  ],
  files: [{ fileId: "s.json", filename: "s.json", language: "json", lines: ["{", "}"] }],
  steps: [
    { stepIndex: 0, nodeId: "n_doc", title: "Read", summary: "Read source." },
    { stepIndex: 1, nodeId: "n_ext", title: "Extract", summary: "Extract JSON." },
  ],
  documents: [
    {
      id: "sparse",
      label: "Sparse",
      excerpt: "No PO present.",
      absentFields: ["po_number"],
      hasMathMismatch: false,
      hasAmbiguousCategory: false,
    },
    {
      id: "mismatch",
      label: "Mismatch",
      excerpt: "Items $420 vs stated $450.",
      absentFields: [],
      hasMathMismatch: true,
      hasAmbiguousCategory: false,
    },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      docId: "sparse",
      toolChoiceMode: "auto",
      nullableOptionalFields: false,
      extensibleAmbiguityEnum: false,
      semanticCrossCheck: false,
      retryWithErrorFeedback: false,
      skipAbsentDataRetry: false,
      trackDetectedPattern: false,
      maxRetries: 2,
    },
    broken: {
      stepIndex: 1,
      docId: "sparse",
      toolChoiceMode: "auto",
      nullableOptionalFields: false,
      extensibleAmbiguityEnum: false,
      semanticCrossCheck: false,
      retryWithErrorFeedback: false,
      skipAbsentDataRetry: false,
      trackDetectedPattern: false,
      maxRetries: 3,
    },
    reference_fix: {
      stepIndex: 1,
      docId: "sparse",
      toolChoiceMode: "forced_tool",
      nullableOptionalFields: true,
      extensibleAmbiguityEnum: true,
      semanticCrossCheck: true,
      retryWithErrorFeedback: true,
      skipAbsentDataRetry: true,
      trackDetectedPattern: true,
      maxRetries: 2,
    },
  },
};

const goalSpec: BreakFixGoalSpec = {
  id: "goal-ui-schema",
  title: "Fix schema pipeline",
  prompt: "Force extraction and allow null.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    {
      code: "FORCED",
      description: "Force tool extraction",
      field: "toolChoiceMode",
      expected: "forced_tool",
    },
    {
      code: "NULLABLE",
      description: "Allow null",
      field: "nullableOptionalFields",
      expected: true,
    },
  ],
};

describe("SchemaRetryPipelineView", () => {
  it("switches documents, toggles controls, and verifies Broken -> Reference Fix transitions", () => {
    const store = createLessonStore({
      lessonId: "lesson-4-3",
      engine,
      engineConfig: config,
      goalSpec,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <SchemaRetryPipelineView
          config={config}
          title="Schema Retry Pipeline"
          simplerViewSummary="Simple view."
          presets={[
            { id: "reset", label: "Reset", description: "Reset" },
            { id: "broken", label: "Load Broken State", description: "Broken" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fix" },
          ]}
          goalSpec={goalSpec}
          skipToTestHref="/learn/lesson-4-3/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("schema-consequence")).toHaveAttribute("data-status", "syntax_error");
    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("schema-consequence")).toHaveAttribute("data-status", "healthy");

    fireEvent.click(screen.getByTestId("doc-mismatch"));
    expect(screen.getByTestId("schema-consequence")).toHaveAttribute(
      "data-status",
      "conflict_flagged",
    );
  });
});
