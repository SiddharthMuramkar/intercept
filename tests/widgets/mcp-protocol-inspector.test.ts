// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type BreakFixGoalSpec,
  MAX_TUTOR_SNAPSHOT_TOKENS,
  runWidgetContractDryRun,
  WidgetStateSnapshotSchema,
} from "@/widgets/contract";
import {
  buildWireFrame,
  engine,
  evaluateBuiltinSelection,
  evaluateErrorRoute,
  resolveMcpScopePrecedence,
} from "@/widgets/engines/mcp-protocol-inspector/engine";
import type { McpProtocolInspectorConfig } from "@/widgets/engines/mcp-protocol-inspector/schema";

const errorRoutingConfig: McpProtocolInspectorConfig = {
  widgetId: "widget-test-mcp-errors",
  scenarioLabel: "Task 2.2 · MCP Error Routing",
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
      message: "Upstream billing API timed out after 5s.",
    },
    {
      id: "err_validation",
      label: "Bad Date Format",
      category: "validation",
      isError: true,
      isRetryable: false,
      structured: true,
      message: "Expected ISO-8601 date YYYY-MM-DD.",
    },
    {
      id: "err_empty",
      label: "Zero Matching Invoices",
      category: "empty_result",
      isError: false,
      isRetryable: false,
      structured: true,
      message: "Query succeeded with 0 matches.",
    },
  ],
  primitives: [
    {
      kind: "tools",
      title: "lookup_invoice",
      summary: "Model-controlled action executing parameterized invoice lookup.",
      samplePayload: '{"name":"lookup_invoice","arguments":{"invoice_id":"INV-9"}}',
    },
    {
      kind: "resources",
      title: "docs://billing/schema",
      summary: "Application-controlled catalog reducing exploratory tool calls.",
      samplePayload: '{"uri":"docs://billing/schema","mimeType":"application/json"}',
    },
    {
      kind: "prompts",
      title: "refund_triage",
      summary: "User-controlled reusable workflow template.",
      samplePayload: '{"name":"refund_triage","arguments":{"order_id":"ORD-42"}}',
    },
  ],
  scopeEntries: [
    {
      scope: "user",
      sourcePath: "~/.claude.json",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/mcp-user",
      authHeader: "Bearer ${GITHUB_TOKEN}",
      hasHardcodedSecret: false,
      timeoutMs: 30000,
    },
    {
      scope: "project",
      sourcePath: ".mcp.json",
      serverName: "github",
      transportType: "http",
      url: "https://api.example.com/mcp-project",
      authHeader: "Bearer ${GITHUB_TOKEN:-fallback}",
      hasHardcodedSecret: false,
      timeoutMs: 15000,
    },
  ],
  builtinTasks: [
    {
      id: "t_grep",
      prompt: "Find all callers of formatRefundError across src/",
      recommendedTool: "Grep",
      fallbackTool: "Read",
      why: "Grep searches file contents directly without reading every file upfront.",
    },
  ],
  envValues: {
    GITHUB_TOKEN: "ghp_demo_token_via_env",
  },
  runtimeNotes: [
    {
      id: "RN-202-TEST",
      title: "MCP 2026-07-28 stateless revision & -32602 error code",
      summary:
        "MCP 2026-07-28 removes initialize/Mcp-Session-Id in favor of server/discover and _meta metadata, and moves missing-resource errors from -32002 to -32602.",
      verifiedAt: "2026-12-21",
      sourceUrl: "https://modelcontextprotocol.io/specification/2026-07-28/changelog",
    },
  ],
  nodes: [
    { id: "node_channel", label: "Error Channel", role: "Wire" },
    { id: "node_taxonomy", label: "Taxonomy", role: "Contract" },
    { id: "node_empty", label: "Empty Result", role: "Routing" },
    { id: "node_recovery", label: "Recovery", role: "Loop" },
  ],
  files: [
    { fileId: "mcp-error.json", filename: "mcp-error.json", language: "json", lines: ["{}"] },
  ],
  steps: [
    { stepIndex: 0, nodeId: "node_channel", title: "Choose channel", summary: "isError vs RPC." },
    { stepIndex: 1, nodeId: "node_taxonomy", title: "Classify", summary: "4 categories." },
    { stepIndex: 2, nodeId: "node_empty", title: "Empty pass", summary: "isError: false." },
    { stepIndex: 3, nodeId: "node_recovery", title: "Recover", summary: "Bounded retry." },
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
      exposeResourcesCatalog: false,
      selectedBuiltinTaskId: "t_grep",
      chosenBuiltinTool: "Read",
      editAnchorUnique: false,
    },
    broken: {
      stepIndex: 0,
      protocolRevision: "2025-11-25",
      activePrimitive: "tools",
      selectedErrorCaseId: "err_empty",
      useStructuredErrors: false,
      conflateEmptyAsError: true,
      enableLocalRetry: false,
      includeProjectScope: true,
      includeLocalOverride: false,
      includeManagedOverride: false,
      useHardcodedSecret: true,
      omitHttpType: true,
      emptyStringEnvTrap: true,
      exposeResourcesCatalog: false,
      selectedBuiltinTaskId: "t_grep",
      chosenBuiltinTool: "Bash",
      editAnchorUnique: false,
    },
    reference_fix: {
      stepIndex: 3,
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
};

const errorGoalSpec: BreakFixGoalSpec = {
  id: "goal-test-mcp-errors",
  title: "Repair MCP error routing",
  prompt: "Return structured errors, keep empty results non-error, and enable bounded local retry.",
  successCriteriaSummary: "All error routing invariants pass.",
  checks: [
    { code: "STRUCTURED_ERRORS", description: "Return errorCategory and isRetryable metadata" },
    { code: "EMPTY_NOT_ERROR", description: "Return isError: false for valid empty results" },
    { code: "BOUNDED_RETRY", description: "Retry transient errors locally with escalation cap" },
  ],
};

describe("mcp-protocol-inspector engine contract & protocol rules", () => {
  it("keeps client-side engine files free of curriculum schema imports", () => {
    const dir = path.resolve(process.cwd(), "src/widgets/engines/mcp-protocol-inspector");
    for (const file of ["schema.ts", "engine.ts", "index.ts"]) {
      const content = fs.readFileSync(path.join(dir, file), "utf8");
      expect(content).not.toMatch(/from\s+["']@\/curriculum\/schema["']/);
    }
  });

  it("passes deterministic runWidgetContractDryRun and keeps snapshots <= 400 tokens", () => {
    const result = runWidgetContractDryRun(engine, errorRoutingConfig, errorGoalSpec);
    expect(result.errors).toEqual([]);
    expect(result.passed).toBe(true);
    expect(result.snapshotTokens.reset).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.broken).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
    expect(result.snapshotTokens.referenceFix).toBeLessThanOrEqual(MAX_TUTOR_SNAPSHOT_TOKENS);
  });

  it("resolves .mcp.json scope precedence (whole-entry wins, no field merge) and catches env/type traps", () => {
    const baseEntries = [
      ...errorRoutingConfig.scopeEntries,
      {
        scope: "local" as const,
        sourcePath: "~/.claude.json (project)",
        serverName: "github",
        transportType: "http" as const,
        url: "https://api.example.com/mcp-local",
        authHeader: "Bearer ${GITHUB_TOKEN:-fallback}",
        hasHardcodedSecret: false,
      },
      {
        scope: "managed" as const,
        sourcePath: "managedMcpServers",
        serverName: "github",
        transportType: "http" as const,
        url: "https://api.example.com/mcp-managed",
        authHeader: "Bearer ${GITHUB_TOKEN:-fallback}",
        hasHardcodedSecret: false,
      },
    ];

    const resolvedEnv = resolveMcpScopePrecedence({
      entries: baseEntries,
      envValues: { GITHUB_TOKEN: "" },
      includeProjectScope: true,
      includeLocalOverride: true,
      includeManagedOverride: true,
      omitHttpType: true,
      useHardcodedSecret: false,
      emptyStringEnvTrap: true,
    });

    expect(resolvedEnv.winner?.scope).toBe("managed");
    expect(resolvedEnv.winner?.timeoutMs).toBeUndefined(); // whole-entry wins, NO merging of project timeoutMs
    expect(resolvedEnv.expandedAuthHeader).toBe("Bearer "); // empty-string trap: VAR="" does NOT use :-fallback!
    expect(resolvedEnv.diagnostics.some((d) => d.code === "MISSING_HTTP_TYPE")).toBe(true);
    expect(resolvedEnv.diagnostics.some((d) => d.code === "EMPTY_ENV_TRAP")).toBe(true);

    const resolvedSecret = resolveMcpScopePrecedence({
      entries: baseEntries,
      envValues: { GITHUB_TOKEN: "ghp_demo" },
      includeProjectScope: true,
      includeLocalOverride: false,
      includeManagedOverride: false,
      omitHttpType: false,
      useHardcodedSecret: true,
      emptyStringEnvTrap: false,
    });
    expect(resolvedSecret.diagnostics.some((d) => d.code === "HARDCODED_SECRET")).toBe(true);
  });

  it("routes MCP isError vs valid empty results and builds accurate 2025-11-25 vs 2026-07-28 frames", () => {
    const conflatedEmpty = evaluateErrorRoute(
      {
        id: "e1",
        label: "Zero rows",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "0 rows",
      },
      { useStructuredErrors: true, conflateEmptyAsError: true, enableLocalRetry: true },
    );
    expect(conflatedEmpty.effectiveIsError).toBe(true);
    expect(conflatedEmpty.action).toBe("false_retry_storm");

    const cleanEmpty = evaluateErrorRoute(
      {
        id: "e1",
        label: "Zero rows",
        category: "empty_result",
        isError: false,
        isRetryable: false,
        structured: true,
        message: "0 rows",
      },
      { useStructuredErrors: true, conflateEmptyAsError: false, enableLocalRetry: true },
    );
    expect(cleanEmpty.effectiveIsError).toBe(false);
    expect(cleanEmpty.action).toBe("accept_empty");

    const opaque = evaluateErrorRoute(
      {
        id: "e2",
        label: "Timeout",
        category: "transient",
        isError: true,
        isRetryable: true,
        structured: true,
        message: "503",
      },
      { useStructuredErrors: false, conflateEmptyAsError: false, enableLocalRetry: false },
    );
    expect(opaque.action).toBe("blind_retry_loop");

    const frameLegacy = buildWireFrame("2025-11-25", "resources");
    expect(frameLegacy.sessionModel).toMatch(/stateful/i);
    expect(frameLegacy.discoveryMethod).toBe("initialize");
    expect(frameLegacy.notFoundErrorCode).toBe(-32002);

    const frameCurrent = buildWireFrame("2026-07-28", "resources");
    expect(frameCurrent.sessionModel).toMatch(/stateless/i);
    expect(frameCurrent.discoveryMethod).toBe("server/discover");
    expect(frameCurrent.notFoundErrorCode).toBe(-32602);
    expect(frameCurrent.subscriptionMethod).toBe("subscriptions/listen");
  });

  it("evaluates built-in tool selection and Edit unique-anchor fallback cleanly", () => {
    const firstTask = errorRoutingConfig.builtinTasks[0];
    if (!firstTask) throw new Error("Expected builtin task");
    const wrongTool = evaluateBuiltinSelection({
      task: firstTask,
      chosenTool: "Bash",
      editAnchorUnique: true,
    });
    expect(wrongTool.passed).toBe(false);

    const editCollision = evaluateBuiltinSelection({
      task: {
        id: "t_edit",
        prompt: "Update a duplicated helper line.",
        recommendedTool: "Edit",
        fallbackTool: "Read+Write",
        why: "Fall back to Read + Write when Edit anchor matches multiple lines.",
      },
      chosenTool: "Edit",
      editAnchorUnique: false,
    });
    expect(editCollision.passed).toBe(false);
    expect(editCollision.message).toMatch(/Read \+ Write/i);
  });

  it("supports all 6 allowlisted Tutor commands, clean rejection, undo fidelity, and a11y summary", () => {
    const initial = engine.init(errorRoutingConfig, "reset");
    const beforeSnap = engine.serializeForTutor(initial, errorRoutingConfig, "lesson");

    const stepRes = engine.applyTutorCommand(
      initial,
      { type: "setStep", stepIndex: 2 },
      errorRoutingConfig,
    );
    expect(stepRes.applied).toBe(true);

    const hlRes = engine.applyTutorCommand(
      stepRes.nextState,
      { type: "highlightNode", nodeId: "node_empty" },
      errorRoutingConfig,
    );
    expect(hlRes.applied).toBe(true);

    const lineRes = engine.applyTutorCommand(
      hlRes.nextState,
      { type: "focusLineRange", fileId: "mcp-error.json", startLine: 1, endLine: 1 },
      errorRoutingConfig,
    );
    expect(lineRes.applied).toBe(true);

    const simplerRes = engine.applyTutorCommand(
      lineRes.nextState,
      { type: "showSimplerView", active: true },
      errorRoutingConfig,
    );
    expect(simplerRes.applied).toBe(true);

    const patchRes = engine.applyTutorCommand(
      simplerRes.nextState,
      {
        type: "applyConfigPatch",
        patch: {
          useStructuredErrors: true,
          conflateEmptyAsError: false,
          enableLocalRetry: true,
          protocolRevision: "2026-07-28",
        },
      },
      errorRoutingConfig,
    );
    expect(patchRes.applied).toBe(true);
    expect(engine.evaluateGoal(patchRes.nextState, errorGoalSpec, errorRoutingConfig).passed).toBe(
      true,
    );

    const badRes = engine.applyTutorCommand(
      patchRes.nextState,
      { type: "highlightNode", nodeId: "nonexistent" },
      errorRoutingConfig,
    );
    expect(badRes.applied).toBe(false);
    expect(badRes.nextState).toBe(patchRes.nextState);

    expect(engine.serializeForTutor(initial, errorRoutingConfig, "lesson")).toEqual(beforeSnap);
    expect(
      WidgetStateSnapshotSchema.safeParse(
        engine.serializeForTutor(patchRes.nextState, errorRoutingConfig, "lesson"),
      ).success,
    ).toBe(true);
    expect(engine.describeForA11y(patchRes.nextState, errorRoutingConfig).length).toBeGreaterThan(
      20,
    );
  });
});
