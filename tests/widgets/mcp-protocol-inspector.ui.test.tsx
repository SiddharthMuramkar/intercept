// @vitest-environment jsdom
// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LessonStoreProvider, type WorkspaceStore } from "@/features/lesson/context";
import { createLessonStore } from "@/features/lesson/store";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import { engine } from "@/widgets/engines/mcp-protocol-inspector/engine";
import type { McpProtocolInspectorConfig } from "@/widgets/engines/mcp-protocol-inspector/schema";
import { McpProtocolInspectorView } from "@/widgets/engines/mcp-protocol-inspector/view";

const config: McpProtocolInspectorConfig = {
  widgetId: "widget-ui-mcp",
  scenarioLabel: "UI Test",
  mode: "config_and_primitives",
  initialStepIndex: 0,
  protocolRevision: "2026-07-28",
  activePrimitive: "tools",
  errorCases: [
    {
      id: "err_empty",
      label: "Zero Matches",
      category: "empty_result",
      isError: false,
      isRetryable: false,
      structured: true,
      message: "0 matches",
    },
  ],
  primitives: [
    {
      kind: "tools",
      title: "search_issues",
      summary: "Model-controlled tool.",
      samplePayload: "{}",
    },
    {
      kind: "resources",
      title: "docs://schema",
      summary: "App-controlled catalog.",
      samplePayload: "{}",
    },
    {
      kind: "prompts",
      title: "triage_bug",
      summary: "User-controlled template.",
      samplePayload: "{}",
    },
  ],
  scopeEntries: [
    {
      scope: "user",
      sourcePath: "~/.claude.json",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/user",
      authHeader: "Bearer ${GITHUB_TOKEN}",
      hasHardcodedSecret: false,
    },
    {
      scope: "project",
      sourcePath: ".mcp.json",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/project",
      authHeader: "Bearer ${GITHUB_TOKEN:-fallback}",
      hasHardcodedSecret: false,
    },
    {
      scope: "local",
      sourcePath: "~/.claude.json (project)",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/local",
      authHeader: "Bearer ${GITHUB_TOKEN}",
      hasHardcodedSecret: false,
    },
    {
      scope: "managed",
      sourcePath: "managedMcpServers",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/managed",
      authHeader: "Bearer ${GITHUB_TOKEN}",
      hasHardcodedSecret: false,
    },
  ],
  builtinTasks: [
    {
      id: "t1",
      prompt: "Locate callers of refundGuard",
      recommendedTool: "Grep",
      fallbackTool: "Read",
      why: "Use Grep for content search.",
    },
  ],
  envValues: { GITHUB_TOKEN: "ghp_sample" },
  runtimeNotes: [
    {
      id: "RN-204",
      title: "MCP 2026-07-28 stateless revision",
      summary: "Uses server/discover and per-request _meta with no Mcp-Session-Id handshake.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
    },
  ],
  nodes: [
    { id: "node_primitives", label: "Primitives", role: "MCP" },
    { id: "node_scope", label: "Scope Stack", role: "Config" },
    { id: "node_wire", label: "Wire Frames", role: "RPC" },
  ],
  files: [{ fileId: ".mcp.json", filename: ".mcp.json", language: "json", lines: ["{}"] }],
  steps: [
    {
      stepIndex: 0,
      nodeId: "node_primitives",
      title: "Pick primitive",
      summary: "Tools vs Resources.",
    },
    {
      stepIndex: 1,
      nodeId: "node_scope",
      title: "Scope order",
      summary: "Managed > Local > Project > User.",
    },
  ],
  presets: {
    reset: {
      stepIndex: 0,
      protocolRevision: "2026-07-28",
      activePrimitive: "tools",
      selectedErrorCaseId: "err_empty",
      useStructuredErrors: true,
      conflateEmptyAsError: false,
      enableLocalRetry: true,
      includeProjectScope: false,
      includeLocalOverride: false,
      includeManagedOverride: false,
      useHardcodedSecret: true,
      omitHttpType: true,
      emptyStringEnvTrap: false,
      exposeResourcesCatalog: false,
      selectedBuiltinTaskId: "t1",
      chosenBuiltinTool: "Grep",
      editAnchorUnique: true,
    },
    broken: {
      stepIndex: 0,
      protocolRevision: "2025-11-25",
      activePrimitive: "tools",
      selectedErrorCaseId: "err_empty",
      useStructuredErrors: true,
      conflateEmptyAsError: false,
      enableLocalRetry: true,
      includeProjectScope: false,
      includeLocalOverride: false,
      includeManagedOverride: false,
      useHardcodedSecret: true,
      omitHttpType: true,
      emptyStringEnvTrap: true,
      exposeResourcesCatalog: false,
      selectedBuiltinTaskId: "t1",
      chosenBuiltinTool: "Grep",
      editAnchorUnique: true,
    },
    reference_fix: {
      stepIndex: 1,
      protocolRevision: "2026-07-28",
      activePrimitive: "resources",
      selectedErrorCaseId: "err_empty",
      useStructuredErrors: true,
      conflateEmptyAsError: false,
      enableLocalRetry: true,
      includeProjectScope: true,
      includeLocalOverride: false,
      includeManagedOverride: false,
      useHardcodedSecret: false,
      omitHttpType: false,
      emptyStringEnvTrap: false,
      exposeResourcesCatalog: true,
      selectedBuiltinTaskId: "t1",
      chosenBuiltinTool: "Grep",
      editAnchorUnique: true,
    },
  },
};

const goalSpec: BreakFixGoalSpec = {
  id: "goal-ui-mcp",
  title: "Fix MCP server config",
  prompt: "Scope in .mcp.json, remove hardcoded secret, set type http, expose resources.",
  successCriteriaSummary: "All checks pass.",
  checks: [
    { code: "PROJECT_SCOPED_MCP", description: "Configure shared server in .mcp.json" },
    { code: "NO_HARDCODED_SECRET", description: "Use env expansion instead of hardcoded token" },
    { code: "EXPLICIT_HTTP_TYPE", description: "Declare type: http" },
    { code: "RESOURCES_CATALOG", description: "Expose catalog via MCP Resources" },
  ],
};

describe("McpProtocolInspectorView", () => {
  it("switches primitives, wire-frame revisions, and passes Broken -> Reference Fix", () => {
    const store = createLessonStore({
      lessonId: "lesson-2-4",
      engine,
      engineConfig: config,
      goalSpec,
      mode: "lesson",
    }) as unknown as WorkspaceStore;

    render(
      <LessonStoreProvider createStore={() => store}>
        <McpProtocolInspectorView
          config={config}
          title="MCP Protocol Inspector"
          simplerViewSummary="Share team MCP servers in .mcp.json."
          presets={[
            { id: "reset", label: "Reset", description: "Reset" },
            { id: "broken", label: "Load Broken State", description: "Broken" },
            { id: "reference_fix", label: "Load Reference Fix", description: "Fixed" },
          ]}
          goalSpec={goalSpec}
          skipToTestHref="/learn/lesson-2-4/test"
        />
      </LessonStoreProvider>,
    );

    expect(screen.getByTestId("widget-runtime-note")).toHaveTextContent("2026-12-21");
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "false");

    fireEvent.click(screen.getByTestId("primitive-resources"));
    expect(screen.getByTestId("wire-frame-panel")).toHaveTextContent("subscriptions/listen");

    fireEvent.click(screen.getByTestId("rev-2025-11-25"));
    expect(screen.getByTestId("wire-frame-panel")).toHaveTextContent("resources/subscribe");

    fireEvent.click(screen.getByTestId("preset-reference_fix"));
    expect(screen.getByTestId("breakfix-status")).toHaveAttribute("data-passed", "true");
    expect(screen.getByTestId("scope-winner")).toHaveTextContent("project");
  });
});
