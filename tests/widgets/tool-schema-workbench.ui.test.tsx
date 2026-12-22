// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import { engine } from "@/widgets/engines/tool-schema-workbench/engine";
import type { ToolSchemaWorkbenchConfig } from "@/widgets/engines/tool-schema-workbench/schema";
import { ToolSchemaWorkbenchView } from "@/widgets/engines/tool-schema-workbench/view";

vi.mock("@/widgets/engines/tool-schema-workbench/codemirror-editor", () => ({
  default: ({ value, onChange }: { value: string; onChange: (next: string) => void }) => (
    <textarea
      data-testid="mocked-codemirror-editor"
      aria-label="Tool definitions JSON editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  ),
}));

const brokenJson = JSON.stringify(
  [
    {
      name: "analyze_content",
      description: "Analyzes content.",
      input_schema: {
        type: "object",
        properties: { data: { type: "string" } },
        required: ["data"],
      },
    },
    {
      name: "analyze_document",
      description: "Analyzes document.",
      input_schema: {
        type: "object",
        properties: { data: { type: "string" } },
        required: ["data"],
      },
    },
  ],
  null,
  2,
);

const fixedJson = JSON.stringify(
  [
    {
      name: "extract_web_results",
      description:
        "Extract structured snippets from public web search URLs. Use for HTML pages. Do not use for stored PDFs; use extract_pdf_clauses instead. Returns concise snippets.",
      input_schema: {
        type: "object",
        properties: { source_url: { type: "string" } },
        required: ["source_url"],
        additionalProperties: false,
      },
      strict: true,
    },
  ],
  null,
  2,
);

const config: ToolSchemaWorkbenchConfig = {
  widgetId: "widget-ui-tsw",
  scenarioLabel: "UI Test",
  mode: "aci_design",
  initialStepIndex: 0,
  systemPromptSample: "Route tools accurately.",
  conflictingSystemPrompt: "Always call analyze_content on document requests.",
  cleanSystemPrompt: "Route web URLs to extract_web_results.",
  modelId: "claude-opus-5-5",
  thinkingMode: "adaptive",
  toolChoiceType: "auto",
  disableParallelToolUse: false,
  strictToolsRequired: true,
  maxAllowedToolsPerAgent: 5,
  roleConstraintLabel: "Research extraction agent",
  forbiddenRoleTools: ["process_refund"],
  toolsJson: brokenJson,
  runtimeNotes: [
    {
      id: "RN-203",
      title: "Forced tool_choice returns HTTP 400 on Opus 5.5 / Sonnet 5.5",
      summary:
        "Claude Opus 5.5, Sonnet 5.5, Fable 5.1-5.2, and Mythos 5.1-5.2 reject forced tool_choice ('any' or named 'tool') with HTTP 400 invalid_request_error.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools",
    },
  ],
  nodes: [
    { id: "node_descriptions", label: "Descriptions", role: "ACI" },
    { id: "node_schemas", label: "Schemas", role: "Zod" },
    { id: "node_prompt", label: "Prompt", role: "Routing" },
    { id: "node_matrix", label: "Matrix", role: "Runtime" },
  ],
  files: [{ fileId: "tools.json", filename: "tools.json", language: "json", lines: ["[]"] }],
  steps: [
    { stepIndex: 0, nodeId: "node_descriptions", title: "Audit names", summary: "Fix overlaps." },
    { stepIndex: 1, nodeId: "node_matrix", title: "Check matrix", summary: "Verify tool_choice." },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      toolsJson: brokenJson,
      systemPromptKeywordConflict: true,
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "auto",
      disableParallelToolUse: false,
      strictToolsRequired: true,
    },
    broken: {
      stepIndex: 0,
      toolsJson: brokenJson,
      systemPromptKeywordConflict: true,
      modelId: "claude-opus-5-5",
      thinkingMode: "enabled",
      toolChoiceType: "any",
      disableParallelToolUse: true,
      strictToolsRequired: true,
    },
    reference_fix: {
      stepIndex: 1,
      toolsJson: fixedJson,
      systemPromptKeywordConflict: false,
      modelId: "claude-opus-5-5",
      thinkingMode: "adaptive",
      toolChoiceType: "auto",
      disableParallelToolUse: false,
      strictToolsRequired: true,
    },
  },
};

const goalSpec: BreakFixGoalSpec = {
  id: "goal-ui-tsw",
  title: "Fix tool definitions",
  prompt: "Fix overlapping tools, strict schema, prompt conflict, and HTTP 400 tool_choice.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    { code: "ZOD_VALID_SCHEMA", description: "Valid strict JSON schema" },
    { code: "ACI_NO_OVERLAP", description: "No overlapping names" },
    { code: "ACI_RICH_DESCRIPTIONS", description: "Rich descriptions" },
    { code: "NO_PROMPT_CONFLICT", description: "Clean system prompt" },
    { code: "TOOL_CHOICE_COMPAT", description: "Valid tool_choice compatibility" },
  ],
};

describe("ToolSchemaWorkbenchView", () => {
  it("renders lazy editor, live compatibility matrix, dated Runtime Note, and Broken -> Reference Fix flow", async () => {
    const store = createLessonStore({
      lessonId: "lesson-2-1",
      engine,
      engineConfig: config,
      goalSpec,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <ToolSchemaWorkbenchView
          config={config}
          title="Tool Schema Workbench"
          simplerViewSummary="Write clear tool descriptions."
          presets={[
            { id: "reset", label: "Reset", description: "Reset state" },
            { id: "broken", label: "Load Broken State", description: "Broken state" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fixed state" },
          ]}
          goalSpec={goalSpec}
          skipToTestHref="/learn/lesson-2-1/test"
        />
      </LessonStoreProvider>,
    );

    expect(await screen.findByTestId("mocked-codemirror-editor")).toBeInTheDocument();
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");
    expect(screen.getByTestId("widget-runtime-note")).toHaveTextContent("2026-12-21");

    fireEvent.click(screen.getByTestId("preset-broken"));
    expect(screen.getByTestId("tool-choice-status")).toHaveAttribute("data-status", "error_400");
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("tool-choice-status")).toHaveAttribute("data-status", "ok");
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
  });
});
