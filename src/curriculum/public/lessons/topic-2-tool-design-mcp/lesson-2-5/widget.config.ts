// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-2-5-builtins",
  engineId: "mcp-protocol-inspector",
  title: "MCP Protocol Inspector — Built-In Tool Router",
  simplerViewSummary:
    "Practice routing search, discovery, incremental reading, and non-unique Edit fallback tasks to Grep, Glob, Read, Edit, Write, and Bash.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Starts on an Edit anchor collision with Edit still selected.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: "Retries Edit endlessly when anchor text is not unique.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description: "Falls back cleanly to Read+Write on non-unique anchor collision.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-2-5-builtins",
    title: "Select the Right Built-In Tool & Fallback",
    prompt:
      "The Edit anchor matches multiple identical lines in the file. Switch from repeated Edit attempts to the reliable Read+Write fallback.",
    successCriteriaSummary:
      "The built-in tool choice matches the task constraints and Edit collision fallback.",
    checks: [
      {
        code: "BUILTIN_TOOL_CHOICE",
        description: "Pick Grep for content, Glob for paths, or Read+Write on Edit collision",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_search", "node_edit", "node_trace"],
    fileIds: ["wrapper.ts"],
    stepCount: 3,
  },
  engineConfig: {
    widgetId: "widget-lesson-2-5-builtins",
    scenarioLabel: "Task 2.5 · Built-In Tools",
    mode: "builtin_selection",
    initialStepIndex: 0,
    protocolRevision: "2026-07-28",
    activePrimitive: "tools",
    errorCases: [
      {
        id: "err_empty",
        label: "No match",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "0 matches.",
      },
    ],
    primitives: [
      {
        kind: "tools",
        title: "Grep / Glob / Read / Edit / Write / Bash",
        summary: "Core Claude Code built-in tools tested on Task 2.5.",
        samplePayload: '{"tool":"Grep","pattern":"export function"}',
      },
      {
        kind: "resources",
        title: "catalog://repo/files",
        summary: "Use Glob for path matching before calling Read selectively.",
        samplePayload: '{"tool":"Glob","pattern":"**/*.test.tsx"}',
      },
      {
        kind: "prompts",
        title: "trace_wrapper_exports",
        summary: "Find exported names first, then Grep each exported symbol across callers.",
        samplePayload: '{"step":1,"action":"list exports"}',
      },
    ],
    scopeEntries: [
      {
        scope: "project",
        sourcePath: ".mcp.json",
        serverName: "local",
        transportType: "http",
        url: "https://mcp.example.com/local",
        authHeader: "Bearer ${MCP_TOKEN}",
        hasHardcodedSecret: false,
      },
    ],
    builtinTasks: [
      {
        id: "task_edit_collision",
        prompt:
          "Update a helper line whose text appears three times in wrapper.ts (non-unique Edit anchor).",
        recommendedTool: "Edit",
        fallbackTool: "Read+Write",
        why: "Edit requires unique anchor text; on collisions fall back to Read + Write.",
      },
      {
        id: "task_glob_paths",
        prompt: "Find all test files matching **/*.test.tsx across the repository.",
        recommendedTool: "Glob",
        fallbackTool: "Bash",
        why: "Glob matches file path and naming patterns without scanning file contents.",
      },
      {
        id: "task_grep_content",
        prompt: "Find every caller of formatBillingError and trace wrapper exports.",
        recommendedTool: "Grep",
        fallbackTool: "Read",
        why: "Grep searches file contents directly so you only Read relevant modules next.",
      },
    ],
    envValues: { MCP_TOKEN: "tok_demo" },
    runtimeNotes: [
      {
        id: "RN-205",
        title: "Structured built-in tools vs shell commands and Messages API server tools",
        summary:
          "Prefer Claude Code Grep/Glob/Read/Edit over shell wrappers inside Bash. Messages API also provides versioned tools like web_search_20260318 and text_editor_20250728.",
        verifiedAt: "2026-12-21",
        sourceUrl: "https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-reference",
      },
    ],
    nodes: [
      { id: "node_search", label: "Grep vs Glob", role: "Discover" },
      { id: "node_edit", label: "Edit Fallback", role: "Modify" },
      { id: "node_trace", label: "Wrapper Trace", role: "Explore" },
    ],
    files: [
      {
        fileId: "wrapper.ts",
        filename: "wrapper.ts",
        language: "ts",
        lines: [
          "export { parseOrder, parseRefund } from './orders';",
          "export function normalizeId(raw: string) { return raw.trim(); }",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_search",
        title: "Grep content, Glob paths",
        summary: "Match error messages/callers with Grep and **/*.test.tsx filenames with Glob.",
      },
      {
        stepIndex: 1,
        nodeId: "node_edit",
        title: "Fall back to Read + Write",
        summary: "When Edit fails due to non-unique anchor text, Read the full file then Write.",
      },
      {
        stepIndex: 2,
        nodeId: "node_trace",
        title: "Trace exports incrementally",
        summary:
          "Identify exported names in wrapper modules first, then Grep each name selectively.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 1,
        protocolRevision: "2026-07-28",
        activePrimitive: "tools",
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
        selectedBuiltinTaskId: "task_edit_collision",
        chosenBuiltinTool: "Edit",
        editAnchorUnique: false,
      },
      broken: {
        stepIndex: 1,
        protocolRevision: "2026-07-28",
        activePrimitive: "tools",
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
        selectedBuiltinTaskId: "task_edit_collision",
        chosenBuiltinTool: "Edit",
        editAnchorUnique: false,
      },
      reference_fix: {
        stepIndex: 1,
        protocolRevision: "2026-07-28",
        activePrimitive: "tools",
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
        selectedBuiltinTaskId: "task_edit_collision",
        chosenBuiltinTool: "Read+Write",
        editAnchorUnique: false,
      },
    },
  },
};
