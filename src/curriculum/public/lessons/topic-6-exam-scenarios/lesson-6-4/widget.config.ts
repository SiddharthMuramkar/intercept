// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-6-4-s4-dev-productivity",
  engineId: "mcp-protocol-inspector",
  title: "Scenario 4 — Developer Productivity MCP Scope, Resources & Built-In Tool Lab",
  simplerViewSummary:
    "Inspect all Scenario 4 traps in one workbench: project .mcp.json precedence without field merging, ${VAR} expansion vs empty-string bugs, MCP Resources catalogs, stateless 2026-07-28 frames, and Grep vs Glob vs Read+Write built-in tool selection.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description:
        "Starts with missing project .mcp.json scope, hardcoded token, omitted HTTP type, and suboptimal built-in tool choice.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description:
        'Stacks every Scenario 4 bug: local override shadowing project, hardcoded secret, missing type: http, VAR="" empty trap, no Resources catalog, legacy 2025-11-25 frame, and Edit failing on non-unique anchor.',
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Project .mcp.json with ${GITHUB_TOKEN}, explicit type: http, clean env expansion, MCP Resources catalog, stateless 2026-07-28, structured errors, and exact built-in tool fallback.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-6-4-s4-dev-productivity",
    title: "Harden a Team Developer Productivity Toolkit (Zero-Sample Synthesis)",
    prompt:
      'An onboarding assistant silently shadows team MCP servers with a broken local override, commits a hardcoded token, omits "type": "http", trips on GITHUB_TOKEN="", hides doc trees behind repeated tool calls, masks empty queries as errors, and retries Edit on a non-unique anchor. Repair every invariant.',
    successCriteriaSummary:
      "Project .mcp.json, env expansion, explicit HTTP type, clean env vars, MCP Resources catalog, structured errors, bounded retry, and correct built-in tool selection all pass.",
    checks: [
      {
        code: "PROJECT_SCOPED_MCP",
        description: "Commit shared team MCP servers in project .mcp.json",
      },
      {
        code: "NO_HARDCODED_SECRET",
        description: "Use ${GITHUB_TOKEN} env expansion instead of hardcoded credentials",
      },
      {
        code: "EXPLICIT_HTTP_TYPE",
        description: 'Declare "type": "http" on URL MCP server entries',
      },
      {
        code: "CLEAN_ENV_EXPANSION",
        description: 'Avoid empty-string VAR="" overriding ${VAR:-default} fallbacks',
      },
      {
        code: "RESOURCES_CATALOG",
        description: "Expose schema/doc trees as MCP Resources to reduce exploratory calls",
      },
      {
        code: "BUILTIN_TOOL_CHOICE",
        description: "Select Read+Write when Edit cannot match a unique anchor",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_builtins", "node_scope", "node_primitives", "node_wire"],
    fileIds: [".mcp.json", "legacy-adapter.ts"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-6-4-s4-dev-productivity",
    scenarioLabel: "Scenario 4 · Developer Productivity with Claude",
    mode: "builtin_selection",
    initialStepIndex: 0,
    protocolRevision: "2026-07-28",
    activePrimitive: "resources",
    errorCases: [
      {
        id: "err_empty_search",
        label: "0 Symbol Hits",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "Symbol query succeeded with 0 matching definitions.",
      },
      {
        id: "err_index_timeout",
        label: "Index Timeout",
        category: "transient",
        isError: true,
        isRetryable: true,
        structured: true,
        message: "Code-graph RPC timed out after 5s; retry once with backoff.",
      },
    ],
    primitives: [
      {
        kind: "tools",
        title: "issue_tracker_search",
        summary:
          "Model-controlled executable query with rich description explaining when it outperforms local Grep for ticket history.",
        samplePayload: '{"name":"issue_tracker_search","arguments":{"query":"billing retry"}}',
      },
      {
        kind: "resources",
        title: "catalog://platform/service-schemas",
        summary:
          "Application-controlled read-only catalog of service docs, dependency graphs, and OpenAPI specs—eliminates repetitive exploratory tool loops.",
        samplePayload: '{"uri":"catalog://platform/service-schemas","mimeType":"application/json"}',
      },
      {
        kind: "prompts",
        title: "legacy_module_walkthrough",
        summary: "User-controlled reusable template for structured unfamiliar-codebase onboarding.",
        samplePayload: '{"name":"legacy_module_walkthrough","arguments":{"dir":"packages/core"}}',
      },
    ],
    scopeEntries: [
      {
        scope: "user",
        sourcePath: "~/.claude.json",
        serverName: "github",
        transportType: "http",
        url: "https://api.example.com/mcp-personal",
        authHeader: "Bearer ${GITHUB_TOKEN}",
        hasHardcodedSecret: false,
        timeoutMs: 30000,
      },
      {
        scope: "project",
        sourcePath: ".mcp.json",
        serverName: "github",
        transportType: "http",
        url: "https://api.example.com/mcp-team",
        authHeader: "Bearer ${GITHUB_TOKEN:-unset}",
        hasHardcodedSecret: false,
        timeoutMs: 15000,
      },
      {
        scope: "local",
        sourcePath: "~/.claude.json (project)",
        serverName: "github",
        transportType: "http",
        url: "https://api.example.com/mcp-local",
        authHeader: "Bearer ${GITHUB_TOKEN}",
        hasHardcodedSecret: false,
      },
      {
        scope: "managed",
        sourcePath: "managedMcpServers",
        serverName: "github",
        transportType: "http",
        url: "https://api.example.com/mcp-enterprise",
        authHeader: "Bearer ${GITHUB_TOKEN}",
        hasHardcodedSecret: false,
      },
    ],
    builtinTasks: [
      {
        id: "task_nonunique_edit",
        prompt: "Update a helper whose anchor repeats 4 times inside legacy-adapter.ts.",
        recommendedTool: "Read+Write",
        fallbackTool: "Read+Write",
        why: "Edit requires a unique anchor; after reading full context, Read + Write avoids failing anchor retries.",
      },
      {
        id: "task_find_symbols",
        prompt: "Find every file referencing deprecated retryToken across 900 files.",
        recommendedTool: "Grep",
        fallbackTool: "Glob",
        why: "Grep searches file contents efficiently; Glob matches path patterns only.",
      },
      {
        id: "task_find_paths",
        prompt: "List all migration SQL files under packages/*/db/.",
        recommendedTool: "Glob",
        fallbackTool: "Grep",
        why: "Glob matches filesystem paths directly without reading file contents.",
      },
    ],
    envValues: { GITHUB_TOKEN: "ghp_env_expanded_team_token" },
    runtimeNotes: [
      {
        id: "RN-604",
        title: "Stateless MCP 2026-07-28 & .mcp.json traps",
        summary:
          '2026-07-28 replaces Mcp-Session-Id with per-request _meta, server/discover, and subscriptions/listen. Scope precedence is managed > local > project > user with whole-entry replacement (no field merging), explicit "type": "http", and VAR="" shadowing defaults.',
        verifiedAt: "2026-12-21",
        sourceUrl: "https://code.claude.com/docs/en/mcp",
      },
    ],
    nodes: [
      { id: "node_builtins", label: "Built-In Tools", role: "Task 2.5" },
      { id: "node_scope", label: ".mcp.json Scope", role: "Task 2.4" },
      { id: "node_primitives", label: "Resources Catalog", role: "MCP" },
      { id: "node_wire", label: "Wire & Errors", role: "RPC" },
    ],
    files: [
      {
        fileId: ".mcp.json",
        filename: ".mcp.json",
        language: "json",
        lines: [
          "{",
          '  "mcpServers": {',
          '    "github": {',
          '      "type": "http",',
          '      "url": "https://api.example.com/mcp-team",',
          '      "headers": { "Authorization": "Bearer ${GITHUB_TOKEN}" }',
          "    }",
          "  }",
          "}",
        ],
      },
      {
        fileId: "legacy-adapter.ts",
        filename: "packages/core/legacy-adapter.ts",
        language: "typescript",
        lines: [
          "// Repeated anchor pattern appears 4 times -> Read + Write fallback",
          "export function normalizeLegacyRecord(row: RawRow) {",
          "  return { id: row.id, updatedAt: row.ts };",
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_builtins",
        title: "Match Built-In Tool To Task",
        summary:
          "Use Grep for contents, Glob for path patterns, and Read+Write when Edit anchors collide.",
      },
      {
        stepIndex: 1,
        nodeId: "node_scope",
        title: "Resolve .mcp.json Scope Precedence",
        summary: "Managed > Local > Project (.mcp.json) > User — whole entry wins with no merge.",
      },
      {
        stepIndex: 2,
        nodeId: "node_primitives",
        title: "Expose Catalogs As MCP Resources",
        summary: "Serve doc hierarchies and schemas as Resources to cut repetitive calls.",
      },
      {
        stepIndex: 3,
        nodeId: "node_wire",
        title: "Inspect Stateless 2026-07-28 Frames & Errors",
        summary: "Keep empty results non-error and retry only transient failures locally.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        protocolRevision: "2026-07-28",
        activePrimitive: "tools",
        selectedErrorCaseId: "err_empty_search",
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
        selectedBuiltinTaskId: "task_nonunique_edit",
        chosenBuiltinTool: "Edit",
        editAnchorUnique: false,
      },
      broken: {
        stepIndex: 1,
        protocolRevision: "2025-11-25",
        activePrimitive: "tools",
        selectedErrorCaseId: "err_empty_search",
        useStructuredErrors: false,
        conflateEmptyAsError: true,
        enableLocalRetry: false,
        includeProjectScope: false,
        includeLocalOverride: true,
        includeManagedOverride: false,
        useHardcodedSecret: true,
        omitHttpType: true,
        emptyStringEnvTrap: true,
        exposeResourcesCatalog: false,
        selectedBuiltinTaskId: "task_nonunique_edit",
        chosenBuiltinTool: "Edit",
        editAnchorUnique: false,
      },
      reference_fix: {
        stepIndex: 2,
        protocolRevision: "2026-07-28",
        activePrimitive: "resources",
        selectedErrorCaseId: "err_empty_search",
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
        selectedBuiltinTaskId: "task_nonunique_edit",
        chosenBuiltinTool: "Read+Write",
        editAnchorUnique: false,
      },
    },
  },
};
