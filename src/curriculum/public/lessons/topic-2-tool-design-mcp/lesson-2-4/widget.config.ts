// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-2-4-mcp-config",
  engineId: "mcp-protocol-inspector",
  title: "MCP Protocol Inspector — Primitives, .mcp.json Scopes & Wire Frames",
  simplerViewSummary:
    "Explore Tools vs Resources vs Prompts, resolve managed/local/project/user .mcp.json precedence without field merging, catch env-expansion bugs, and compare 2025-11-25 vs stateless 2026-07-28 wire frames.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Starts with missing project scope, hardcoded secret, and missing HTTP type.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: 'Legacy 2025-11-25 frame, hardcoded token, omitted type: http, and VAR="" trap.',
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Project .mcp.json with ${GITHUB_TOKEN}, type: http, Resources catalog, stateless 2026-07-28.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-2-4-mcp-config",
    title: "Harden Team MCP Integration & Expose Resource Catalogs",
    prompt:
      'A teammate committed a hardcoded token, omitted "type": "http", left an empty GITHUB_TOKEN="" trap, and omitted the project .mcp.json server and Resources catalog. Repair all five invariants.',
    successCriteriaSummary:
      "Project .mcp.json uses env expansion with explicit type: http, zero hardcoded secrets, clean env expansion, and MCP Resources catalog enabled.",
    checks: [
      { code: "PROJECT_SCOPED_MCP", description: "Put shared team servers in project .mcp.json" },
      {
        code: "NO_HARDCODED_SECRET",
        description: "Expand ${GITHUB_TOKEN} from env instead of committing secrets",
      },
      { code: "EXPLICIT_HTTP_TYPE", description: 'Declare "type": "http" on URL MCP entries' },
      {
        code: "CLEAN_ENV_EXPANSION",
        description: "Unset empty env vars so ${VAR:-default} resolves cleanly",
      },
      {
        code: "RESOURCES_CATALOG",
        description: "Expose documentation/schema trees via MCP Resources",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_primitives", "node_scope", "node_wire", "node_discovery"],
    fileIds: [".mcp.json"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-2-4-mcp-config",
    scenarioLabel: "Task 2.4 · MCP Integration",
    mode: "config_and_primitives",
    initialStepIndex: 0,
    protocolRevision: "2026-07-28",
    activePrimitive: "tools",
    errorCases: [
      {
        id: "err_empty",
        label: "0 Matches",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "Query succeeded with 0 results.",
      },
    ],
    primitives: [
      {
        kind: "tools",
        title: "jira_issues_search",
        summary:
          "Model-controlled executable action discovered at connection time across all configured MCP servers. Rich descriptions prevent defaulting to Grep.",
        samplePayload: '{"name":"jira_issues_search","arguments":{"jql":"project = CORE"}}',
      },
      {
        kind: "resources",
        title: "catalog://repo/doc-tree",
        summary:
          "Application-controlled read-only content catalog (schemas, issue summaries, doc hierarchies) that cuts repetitive exploratory tool calls.",
        samplePayload: '{"uri":"catalog://repo/doc-tree","mimeType":"application/json"}',
      },
      {
        kind: "prompts",
        title: "release_readiness_review",
        summary: "User-controlled reusable prompt template parameterized for repeatable workflows.",
        samplePayload: '{"name":"release_readiness_review","arguments":{"service":"payments"}}',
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
        authHeader: "Bearer ${GITHUB_TOKEN:-missing}",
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
        id: "t_grep",
        prompt: "Search codebase for MCP server names.",
        recommendedTool: "Grep",
        fallbackTool: "Read",
        why: "Grep searches content across files.",
      },
    ],
    envValues: { GITHUB_TOKEN: "ghp_env_expanded_token" },
    runtimeNotes: [
      {
        id: "RN-204",
        title: "Stateless MCP 2026-07-28 & .mcp.json operational traps",
        summary:
          '2026-07-28 uses server/discover + _meta (no Mcp-Session-Id), POST-only Streamable HTTP, and subscriptions/listen. In Claude Code, managed > local > project > user (whole entry wins, no field merge) and VAR="" defeats ${VAR:-default}.',
        verifiedAt: "2026-12-21",
        sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
      },
    ],
    nodes: [
      { id: "node_primitives", label: "Primitives", role: "MCP" },
      { id: "node_scope", label: "Scope Stack", role: "Config" },
      { id: "node_wire", label: "Wire Frames", role: "RPC" },
      { id: "node_discovery", label: "Discovery", role: "Routing" },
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
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_primitives",
        title: "Pick Tools vs Resources vs Prompts",
        summary:
          "Expose doc trees, schemas, and issue summaries as Resources to reduce exploratory calls.",
      },
      {
        stepIndex: 1,
        nodeId: "node_scope",
        title: "Scope .mcp.json vs ~/.claude.json",
        summary: "Managed > Local > Project (.mcp.json) > User — whole entry wins without merging.",
      },
      {
        stepIndex: 2,
        nodeId: "node_wire",
        title: "Compare stateless 2026-07-28 wire frames",
        summary:
          "Toggle 2025-11-25 vs 2026-07-28 to inspect server/discover and subscriptions/listen.",
      },
      {
        stepIndex: 3,
        nodeId: "node_discovery",
        title: "Beat built-in Grep bias",
        summary: "Use community servers for standard SaaS and write rich MCP descriptions.",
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
        selectedBuiltinTaskId: "t_grep",
        chosenBuiltinTool: "Grep",
        editAnchorUnique: true,
      },
      broken: {
        stepIndex: 2,
        protocolRevision: "2025-11-25",
        activePrimitive: "tools",
        selectedErrorCaseId: "err_empty",
        useStructuredErrors: true,
        conflateEmptyAsError: false,
        enableLocalRetry: true,
        includeProjectScope: false,
        includeLocalOverride: true,
        includeManagedOverride: false,
        useHardcodedSecret: true,
        omitHttpType: true,
        emptyStringEnvTrap: true,
        exposeResourcesCatalog: false,
        selectedBuiltinTaskId: "t_grep",
        chosenBuiltinTool: "Grep",
        editAnchorUnique: true,
      },
      reference_fix: {
        stepIndex: 2,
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
        selectedBuiltinTaskId: "t_grep",
        chosenBuiltinTool: "Grep",
        editAnchorUnique: true,
      },
    },
  },
};
