// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import type { WidgetConfig } from "@/curriculum/schema";

export const widgetConfig: WidgetConfig = {
  widgetId: "widget-lesson-2-2-errors",
  engineId: "mcp-protocol-inspector",
  title: "MCP Protocol Inspector — isError & Recovery Routing",
  simplerViewSummary:
    "Test how transient, validation, business, permission, and valid empty-result responses route through MCP isError without triggering blind retry storms.",
  presets: [
    {
      id: "reset",
      label: "Reset",
      description: "Starts on an empty query misflagged with opaque errors.",
    },
    {
      id: "broken",
      label: "Load Broken State",
      description: "Opaque 'Operation failed', empty results flagged as errors, no local retry.",
    },
    {
      id: "reference_fix",
      label: "Load Reference Fix",
      description:
        "Structured errorCategory/isRetryable, isError: false for empty results, local retry.",
    },
  ],
  goalSpec: {
    id: "goal-lesson-2-2-errors",
    title: "Stop Blind Retry Storms on MCP Failures",
    prompt:
      "Support agents keep retrying invalid dates, $750 policy denials, and valid 0-row queries. Turn on structured error metadata, stop flagging empty results as isError: true, and enable bounded local retry for transient outages.",
    successCriteriaSummary:
      "All three error-routing invariants pass and valid empty results return isError: false.",
    checks: [
      {
        code: "STRUCTURED_ERRORS",
        description: "Return errorCategory, isRetryable, and actionable explanations",
      },
      {
        code: "EMPTY_NOT_ERROR",
        description: "Keep valid empty query results as isError: false",
      },
      {
        code: "BOUNDED_RETRY",
        description: "Retry transient failures locally before escalating with partial results",
      },
    ],
  },
  crossLinkTargets: {
    nodeIds: ["node_channel", "node_taxonomy", "node_empty", "node_recovery"],
    fileIds: ["mcp-error.json"],
    stepCount: 4,
  },
  engineConfig: {
    widgetId: "widget-lesson-2-2-errors",
    scenarioLabel: "Task 2.2 · MCP Error Contracts",
    mode: "error_routing",
    initialStepIndex: 0,
    protocolRevision: "2026-07-28",
    activePrimitive: "tools",
    errorCases: [
      {
        id: "err_transient",
        label: "HTTP 503 Timeout",
        category: "transient",
        isError: true,
        isRetryable: true,
        structured: true,
        message: "Payments gateway timed out after 5s. Retry with backoff up to 3 attempts.",
      },
      {
        id: "err_validation",
        label: "Bad Date Format",
        category: "validation",
        isError: true,
        isRetryable: false,
        structured: true,
        message: "Expected ISO-8601 date YYYY-MM-DD for start_date.",
      },
      {
        id: "err_business",
        label: "Refund > $500 Policy",
        category: "business",
        isError: true,
        isRetryable: false,
        structured: true,
        message: "Refunds above $500 require manager approval before processing.",
      },
      {
        id: "err_permission",
        label: "403 Missing Scope",
        category: "permission",
        isError: true,
        isRetryable: false,
        structured: true,
        message: "Caller lacks billing:refund_write scope. Escalate to coordinator.",
      },
      {
        id: "err_empty",
        label: "0 Matching Orders",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "Query succeeded with 0 matching orders.",
      },
    ],
    primitives: [
      {
        kind: "tools",
        title: "process_refund",
        summary: "Executes bounded refund checks and returns structured MCP isError payloads.",
        samplePayload:
          '{"name":"process_refund","arguments":{"order_id":"ORD-10","amount_usd":750}}',
      },
      {
        kind: "resources",
        title: "policy://refunds/limits",
        summary: "Exposes refund caps as read-only content.",
        samplePayload: '{"uri":"policy://refunds/limits","mimeType":"application/json"}',
      },
      {
        kind: "prompts",
        title: "refund_escalation",
        summary: "Reusable template for manager-approval handoffs.",
        samplePayload: '{"name":"refund_escalation","arguments":{"order_id":"ORD-10"}}',
      },
    ],
    scopeEntries: [
      {
        scope: "project",
        sourcePath: ".mcp.json",
        serverName: "billing",
        transportType: "http",
        url: "https://mcp.example.com/billing",
        authHeader: "Bearer ${BILLING_TOKEN}",
        hasHardcodedSecret: false,
      },
    ],
    builtinTasks: [
      {
        id: "t_grep",
        prompt: "Search codebase for errorCategory usage.",
        recommendedTool: "Grep",
        fallbackTool: "Read",
        why: "Grep searches file contents directly.",
      },
    ],
    envValues: { BILLING_TOKEN: "tok_demo" },
    runtimeNotes: [
      {
        id: "RN-202",
        title: "MCP 2026-07-28 uses -32602 for missing resources and SEP-1303 isError",
        summary:
          "Protocol errors (unknown tool, missing resource) return JSON-RPC -32602; recoverable tool validation/execution failures return isError: true.",
        verifiedAt: "2026-12-21",
        sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
      },
    ],
    nodes: [
      { id: "node_channel", label: "Error Channel", role: "Wire" },
      { id: "node_taxonomy", label: "4-Class Taxonomy", role: "Contract" },
      { id: "node_empty", label: "Empty Result", role: "Routing" },
      { id: "node_recovery", label: "Local Recovery", role: "Loop" },
    ],
    files: [
      {
        fileId: "mcp-error.json",
        filename: "mcp-error.json",
        language: "json",
        lines: [
          "{",
          '  "resultType": "complete",',
          '  "isError": true,',
          '  "structuredContent": { "errorCategory": "business", "isRetryable": false }',
          "}",
        ],
      },
    ],
    steps: [
      {
        stepIndex: 0,
        nodeId: "node_channel",
        title: "Pick the right channel",
        summary:
          "Protocol errors use JSON-RPC error objects; recoverable failures use isError: true.",
      },
      {
        stepIndex: 1,
        nodeId: "node_taxonomy",
        title: "Classify errors explicitly",
        summary: "Tag transient, validation, business, and permission failures with isRetryable.",
      },
      {
        stepIndex: 2,
        nodeId: "node_empty",
        title: "Keep empty results non-error",
        summary: "A successful query returning 0 rows uses isError: false with matches: [].",
      },
      {
        stepIndex: 3,
        nodeId: "node_recovery",
        title: "Recover locally, escalate cleanly",
        summary:
          "Subagents retry transient errors within a cap and escalate partial results only when exhausted.",
      },
    ],
    presets: {
      reset: {
        stepIndex: 0,
        protocolRevision: "2026-07-28",
        activePrimitive: "tools",
        selectedErrorCaseId: "err_empty",
        useStructuredErrors: false,
        conflateEmptyAsError: true,
        enableLocalRetry: false,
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
      broken: {
        stepIndex: 0,
        protocolRevision: "2025-11-25",
        activePrimitive: "tools",
        selectedErrorCaseId: "err_business",
        useStructuredErrors: false,
        conflateEmptyAsError: true,
        enableLocalRetry: false,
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
      reference_fix: {
        stepIndex: 3,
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
        selectedBuiltinTaskId: "t_grep",
        chosenBuiltinTool: "Grep",
        editAnchorUnique: true,
      },
    },
  },
};
