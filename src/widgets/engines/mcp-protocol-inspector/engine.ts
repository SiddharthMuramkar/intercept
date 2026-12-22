// biome-ignore-all lint/suspicious/noTemplateCurlyInString: documents shell env expansion syntax in .mcp.json
/**
 * mcp-protocol-inspector — pure, deterministic WidgetEngine (ADR-0001).
 *
 * Powers MCP isError vs valid empty-result routing, .mcp.json scope precedence & env-expansion
 * checks, Tools/Resources/Prompts primitives, 2025-11-25 vs 2026-07-28 stateless wire frames,
 * and Claude Code built-in tool selection. Framework-free, zero curriculum-schema imports.
 */

import {
  type BreakFixGoalSpec,
  type GoalEvaluationResult,
  type TutorCommandResult,
  type TutorWidgetCommand,
  TutorWidgetCommandSchema,
  type WidgetEngine,
  type WidgetMode,
  type WidgetStateSnapshot,
  type WidgetValidTargets,
} from "@/widgets/contract";
import {
  type BooleanStateFlag,
  BUILTIN_TOOL_NAMES,
  type BuiltinTaskDef,
  type BuiltinToolName,
  type InspectorRecordedAction,
  MCP_PRIMITIVE_KINDS,
  MCP_PROTOCOL_REVISIONS,
  type McpErrorCase,
  type McpPrimitiveKind,
  type McpProtocolInspectorAction,
  type McpProtocolInspectorConfig,
  McpProtocolInspectorConfigSchema,
  type McpProtocolInspectorState,
  type McpProtocolRevision,
  type McpScopeEntry,
  type McpScopeLevel,
} from "./schema";

const MAX_RECENT_ACTIONS = 5;

const SCOPE_RANK: Readonly<Record<McpScopeLevel, number>> = {
  user: 1,
  project: 2,
  local: 3,
  managed: 4,
};

export interface ErrorRouteResult {
  readonly effectiveIsError: boolean;
  readonly action:
    | "accept_empty"
    | "false_retry_storm"
    | "blind_retry_loop"
    | "local_bounded_retry"
    | "fix_arguments"
    | "customer_message"
    | "escalate_permission";
  readonly headline: string;
  readonly detail: string;
  readonly wireJson: string;
}

export function evaluateErrorRoute(
  errorCase: McpErrorCase,
  opts: {
    readonly useStructuredErrors: boolean;
    readonly conflateEmptyAsError: boolean;
    readonly enableLocalRetry: boolean;
  },
): ErrorRouteResult {
  if (errorCase.category === "empty_result") {
    if (opts.conflateEmptyAsError) {
      return {
        effectiveIsError: true,
        action: "false_retry_storm",
        headline: "Empty result misflagged as isError: true",
        detail:
          "The agent mistakes 0 matching rows for an access failure and wastes retries instead of reporting no matches.",
        wireJson: JSON.stringify(
          {
            resultType: "complete",
            isError: true,
            content: [{ type: "text", text: "Operation failed: no records found." }],
          },
          null,
          2,
        ),
      };
    }
    return {
      effectiveIsError: false,
      action: "accept_empty",
      headline: "Valid empty result (isError: false)",
      detail:
        "Zero matches is a successful query, not a failure. Return an explicit empty array so the agent stops cleanly.",
      wireJson: JSON.stringify(
        {
          resultType: "complete",
          isError: false,
          structuredContent: { matches: [], totalMatches: 0 },
        },
        null,
        2,
      ),
    };
  }

  if (!opts.useStructuredErrors) {
    return {
      effectiveIsError: true,
      action: "blind_retry_loop",
      headline: 'Opaque "Operation failed" causes blind retries',
      detail:
        "Without errorCategory and isRetryable, the agent cannot tell transient outages from bad dates, policy caps, or 403 denials.",
      wireJson: JSON.stringify(
        {
          resultType: "complete",
          isError: true,
          content: [{ type: "text", text: "Operation failed." }],
        },
        null,
        2,
      ),
    };
  }

  if (errorCase.category === "transient") {
    return {
      effectiveIsError: true,
      action: opts.enableLocalRetry ? "local_bounded_retry" : "blind_retry_loop",
      headline: opts.enableLocalRetry
        ? "Bounded local retry (transient, isRetryable: true)"
        : "Transient error escalated prematurely",
      detail: opts.enableLocalRetry
        ? "Subagent retries with backoff up to its cap and escalates only if exhausted with partial results."
        : "Enable bounded local retry so transient timeouts resolve inside the subagent before escalating.",
      wireJson: JSON.stringify(
        {
          resultType: "complete",
          isError: true,
          structuredContent: {
            errorCategory: "transient",
            isRetryable: true,
            message: errorCase.message,
          },
        },
        null,
        2,
      ),
    };
  }

  if (errorCase.category === "validation") {
    return {
      effectiveIsError: true,
      action: "fix_arguments",
      headline: "Validation error (isRetryable: false) — fix inputs",
      detail: "Do not replay identical arguments. Correct the input format and call once more.",
      wireJson: JSON.stringify(
        {
          resultType: "complete",
          isError: true,
          structuredContent: {
            errorCategory: "validation",
            isRetryable: false,
            message: errorCase.message,
          },
        },
        null,
        2,
      ),
    };
  }

  if (errorCase.category === "business") {
    return {
      effectiveIsError: true,
      action: "customer_message",
      headline: "Business policy violation (isRetryable: false)",
      detail:
        "Surface the customer-friendly policy explanation and switch to the escalation workflow without retrying.",
      wireJson: JSON.stringify(
        {
          resultType: "complete",
          isError: true,
          structuredContent: {
            errorCategory: "business",
            isRetryable: false,
            message: errorCase.message,
          },
        },
        null,
        2,
      ),
    };
  }

  return {
    effectiveIsError: true,
    action: "escalate_permission",
    headline: "Permission denied (isRetryable: false) — escalate",
    detail: "Stop retrying and escalate to coordinator/human with the missing scope or role.",
    wireJson: JSON.stringify(
      {
        resultType: "complete",
        isError: true,
        structuredContent: {
          errorCategory: "permission",
          isRetryable: false,
          message: errorCase.message,
        },
      },
      null,
      2,
    ),
  };
}

export interface ScopeDiagnostic {
  readonly code: string;
  readonly severity: "error" | "warning";
  readonly message: string;
}

export interface ResolvedScopeResult {
  readonly activeEntries: readonly McpScopeEntry[];
  readonly winner: McpScopeEntry | null;
  readonly expandedAuthHeader: string;
  readonly diagnostics: readonly ScopeDiagnostic[];
}

function expandEnvTemplate(template: string, envValues: Readonly<Record<string, string>>): string {
  return template.replace(
    /\$\{([A-Z0-9_]+)(?::-([^}]*))?\}/g,
    (_full, name: string, fallback?: string) => {
      // Matches shell/Claude Code semantics: VAR="" counts as set and does NOT fall back!
      if (Object.hasOwn(envValues, name)) {
        return envValues[name] ?? "";
      }
      return fallback ?? "";
    },
  );
}

export function resolveMcpScopePrecedence(params: {
  readonly entries: readonly McpScopeEntry[];
  readonly envValues: Readonly<Record<string, string>>;
  readonly includeProjectScope: boolean;
  readonly includeLocalOverride: boolean;
  readonly includeManagedOverride: boolean;
  readonly omitHttpType: boolean;
  readonly useHardcodedSecret: boolean;
  readonly emptyStringEnvTrap: boolean;
}): ResolvedScopeResult {
  const activeEntries = params.entries
    .filter((entry) => {
      if (entry.scope === "project" && !params.includeProjectScope) return false;
      if (entry.scope === "local" && !params.includeLocalOverride) return false;
      if (entry.scope === "managed" && !params.includeManagedOverride) return false;
      return true;
    })
    .sort((a, b) => SCOPE_RANK[b.scope] - SCOPE_RANK[a.scope]);

  const winner = activeEntries[0] ?? null;
  const effectiveEnv = params.emptyStringEnvTrap
    ? { ...params.envValues, GITHUB_TOKEN: "" }
    : params.envValues;
  const rawHeader = params.useHardcodedSecret
    ? "Bearer ghp_HARDCODED_SECRET_DO_NOT_COMMIT"
    : (winner?.authHeader ?? "Bearer ${GITHUB_TOKEN}");
  const expandedAuthHeader = expandEnvTemplate(rawHeader, effectiveEnv);

  const diagnostics: ScopeDiagnostic[] = [];
  if (params.useHardcodedSecret) {
    diagnostics.push({
      code: "HARDCODED_SECRET",
      severity: "error",
      message: "Hardcoded credential in .mcp.json leaks secrets into VCS; use ${GITHUB_TOKEN}.",
    });
  }
  if (params.omitHttpType) {
    diagnostics.push({
      code: "MISSING_HTTP_TYPE",
      severity: "error",
      message: 'URL entry without "type": "http" is treated as stdio and skipped with an error.',
    });
  }
  if (params.emptyStringEnvTrap) {
    diagnostics.push({
      code: "EMPTY_ENV_TRAP",
      severity: "warning",
      message:
        'GITHUB_TOKEN="" counts as set, so ${GITHUB_TOKEN:-fallback} expands to "" instead of fallback.',
    });
  }
  if (!params.includeProjectScope) {
    diagnostics.push({
      code: "PROJECT_SCOPE_MISSING",
      severity: "warning",
      message:
        "Team server is missing from project-scoped .mcp.json; teammates will not receive it.",
    });
  }

  return { activeEntries, winner, expandedAuthHeader, diagnostics };
}

export interface WireFrameView {
  readonly revision: McpProtocolRevision;
  readonly sessionModel: string;
  readonly discoveryMethod: string;
  readonly subscriptionMethod: string;
  readonly notFoundErrorCode: -32002 | -32602;
  readonly transportSummary: string;
  readonly requestJson: string;
  readonly responseJson: string;
}

export function buildWireFrame(
  revision: McpProtocolRevision,
  primitive: McpPrimitiveKind,
): WireFrameView {
  if (revision === "2025-11-25") {
    const requestObj =
      primitive === "tools"
        ? { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "search_issues" } }
        : primitive === "resources"
          ? {
              jsonrpc: "2.0",
              id: 2,
              method: "resources/subscribe",
              params: { uri: "docs://billing/schema" },
            }
          : { jsonrpc: "2.0", id: 2, method: "prompts/get", params: { name: "refund_triage" } };
    return {
      revision,
      sessionModel: "Stateful (initialize + Mcp-Session-Id)",
      discoveryMethod: "initialize",
      subscriptionMethod: "resources/subscribe",
      notFoundErrorCode: -32002,
      transportSummary: "Streamable HTTP with GET SSE + Last-Event-ID resumability",
      requestJson: JSON.stringify(requestObj, null, 2),
      responseJson: JSON.stringify(
        {
          jsonrpc: "2.0",
          id: 2,
          result:
            primitive === "resources"
              ? { contents: [{ uri: "docs://billing/schema", text: "{...}" }] }
              : { content: [{ type: "text", text: "ok" }], isError: false },
        },
        null,
        2,
      ),
    };
  }

  const requestObj =
    primitive === "tools"
      ? {
          jsonrpc: "2.0",
          id: 7,
          method: "tools/call",
          params: {
            name: "search_issues",
            _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" },
          },
        }
      : primitive === "resources"
        ? {
            jsonrpc: "2.0",
            id: 7,
            method: "subscriptions/listen",
            params: {
              uri: "docs://billing/schema",
              _meta: { "io.modelcontextprotocol/subscriptionId": "sub_01" },
            },
          }
        : {
            jsonrpc: "2.0",
            id: 7,
            method: "prompts/get",
            params: {
              name: "refund_triage",
              _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" },
            },
          };

  return {
    revision,
    sessionModel: "Stateless (no Mcp-Session-Id; per-request _meta)",
    discoveryMethod: "server/discover",
    subscriptionMethod: "subscriptions/listen",
    notFoundErrorCode: -32602,
    transportSummary: "POST-only Streamable HTTP; broken stream retries with new id",
    requestJson: JSON.stringify(requestObj, null, 2),
    responseJson: JSON.stringify(
      {
        jsonrpc: "2.0",
        id: 7,
        result: {
          resultType: "complete",
          ttlMs: 30000,
          cacheScope: "private",
          ...(primitive === "resources"
            ? { contents: [{ uri: "docs://billing/schema", text: "{...}" }] }
            : { content: [{ type: "text", text: "ok" }], isError: false }),
        },
      },
      null,
      2,
    ),
  };
}

export function evaluateBuiltinSelection(params: {
  readonly task: BuiltinTaskDef;
  readonly chosenTool: BuiltinToolName;
  readonly editAnchorUnique: boolean;
}): { readonly passed: boolean; readonly message: string } {
  if (params.task.recommendedTool === "Edit" && !params.editAnchorUnique) {
    if (params.chosenTool === "Read+Write") {
      return {
        passed: true,
        message: "Correct fallback: Read full file then Write when Edit anchor is not unique.",
      };
    }
    return {
      passed: false,
      message:
        "Edit anchor is non-unique; repeating Edit fails. Fall back to Read + Write for reliable updates.",
    };
  }
  if (params.chosenTool === params.task.recommendedTool) {
    return { passed: true, message: params.task.why };
  }
  return {
    passed: false,
    message: `Prefer ${params.task.recommendedTool} here. ${params.task.why}`,
  };
}

function appendAction(
  actions: readonly InspectorRecordedAction[],
  type: string,
  target: string | undefined,
  atMs?: number,
): readonly InspectorRecordedAction[] {
  const entry: InspectorRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? actions.length * 1000,
  };
  return [...actions, entry].slice(-MAX_RECENT_ACTIONS);
}

function buildStateFromPreset(
  config: McpProtocolInspectorConfig,
  presetId: string,
): McpProtocolInspectorState | null {
  const preset = config.presets[presetId];
  if (!preset) return null;
  return {
    stepIndex: preset.stepIndex,
    protocolRevision: preset.protocolRevision,
    activePrimitive: preset.activePrimitive,
    selectedErrorCaseId: preset.selectedErrorCaseId,
    useStructuredErrors: preset.useStructuredErrors,
    conflateEmptyAsError: preset.conflateEmptyAsError,
    enableLocalRetry: preset.enableLocalRetry,
    includeProjectScope: preset.includeProjectScope,
    includeLocalOverride: preset.includeLocalOverride,
    includeManagedOverride: preset.includeManagedOverride,
    useHardcodedSecret: preset.useHardcodedSecret,
    omitHttpType: preset.omitHttpType,
    emptyStringEnvTrap: preset.emptyStringEnvTrap,
    exposeResourcesCatalog: preset.exposeResourcesCatalog,
    selectedBuiltinTaskId: preset.selectedBuiltinTaskId,
    chosenBuiltinTool: preset.chosenBuiltinTool,
    editAnchorUnique: preset.editAnchorUnique,
    activePreset: presetId,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function evaluateCheckFailures(
  state: McpProtocolInspectorState,
  config: McpProtocolInspectorConfig,
): readonly { readonly code: string; readonly targetId?: string; readonly message: string }[] {
  const failures: { code: string; targetId?: string; message: string }[] = [];
  if (!state.useStructuredErrors) {
    failures.push({
      code: "STRUCTURED_ERRORS",
      targetId: "node_taxonomy",
      message: "Opaque errors hide errorCategory and isRetryable.",
    });
  }
  if (state.conflateEmptyAsError) {
    failures.push({
      code: "EMPTY_NOT_ERROR",
      targetId: "node_empty",
      message: "Valid empty query results are flagged as isError: true.",
    });
  }
  if (!state.enableLocalRetry) {
    failures.push({
      code: "BOUNDED_RETRY",
      targetId: "node_recovery",
      message: "Transient errors lack bounded local subagent retry.",
    });
  }
  if (!state.includeProjectScope) {
    failures.push({
      code: "PROJECT_SCOPED_MCP",
      targetId: "node_scope",
      message: "Shared server must live in project .mcp.json.",
    });
  }
  if (state.useHardcodedSecret) {
    failures.push({
      code: "NO_HARDCODED_SECRET",
      targetId: "node_scope",
      message: "Replace hardcoded credential with ${VAR} env expansion.",
    });
  }
  if (state.omitHttpType) {
    failures.push({
      code: "EXPLICIT_HTTP_TYPE",
      targetId: "node_wire",
      message: 'URL server entry must declare "type": "http".',
    });
  }
  if (state.emptyStringEnvTrap) {
    failures.push({
      code: "CLEAN_ENV_EXPANSION",
      targetId: "node_scope",
      message: "Unset empty env var so ${VAR:-default} expands cleanly.",
    });
  }
  if (!state.exposeResourcesCatalog) {
    failures.push({
      code: "RESOURCES_CATALOG",
      targetId: "node_primitives",
      message: "Expose content catalog via MCP Resources.",
    });
  }
  if (config.mode === "builtin_selection") {
    const task =
      config.builtinTasks.find((t) => t.id === state.selectedBuiltinTaskId) ??
      config.builtinTasks[0];
    if (task) {
      const check = evaluateBuiltinSelection({
        task,
        chosenTool: state.chosenBuiltinTool,
        editAnchorUnique: state.editAnchorUnique,
      });
      if (!check.passed) {
        failures.push({
          code: "BUILTIN_TOOL_CHOICE",
          targetId: config.nodes[0]?.id,
          message: check.message.slice(0, 120),
        });
      }
    }
  }
  return failures;
}

const BOOLEAN_FLAGS: ReadonlySet<string> = new Set<BooleanStateFlag>([
  "useStructuredErrors",
  "conflateEmptyAsError",
  "enableLocalRetry",
  "includeProjectScope",
  "includeLocalOverride",
  "includeManagedOverride",
  "useHardcodedSecret",
  "omitHttpType",
  "emptyStringEnvTrap",
  "exposeResourcesCatalog",
  "editAnchorUnique",
]);

function computeDiffFromInitial(
  state: McpProtocolInspectorState,
  config: McpProtocolInspectorConfig,
): { field: string; from: string; to: string }[] {
  const initial = buildStateFromPreset(config, "reset");
  if (!initial) return [];
  const diffs: { field: string; from: string; to: string }[] = [];
  if (state.protocolRevision !== initial.protocolRevision) {
    diffs.push({
      field: "revision",
      from: initial.protocolRevision,
      to: state.protocolRevision,
    });
  }
  if (state.activePrimitive !== initial.activePrimitive) {
    diffs.push({ field: "primitive", from: initial.activePrimitive, to: state.activePrimitive });
  }
  if (state.useStructuredErrors !== initial.useStructuredErrors) {
    diffs.push({
      field: "structured",
      from: String(initial.useStructuredErrors),
      to: String(state.useStructuredErrors),
    });
  }
  if (state.conflateEmptyAsError !== initial.conflateEmptyAsError) {
    diffs.push({
      field: "emptyErr",
      from: String(initial.conflateEmptyAsError),
      to: String(state.conflateEmptyAsError),
    });
  }
  return diffs.slice(0, 4);
}

export const engine: WidgetEngine<
  McpProtocolInspectorConfig,
  McpProtocolInspectorState,
  McpProtocolInspectorAction
> = {
  kind: "mcp-protocol-inspector",
  configSchema: McpProtocolInspectorConfigSchema,
  commandSchema: TutorWidgetCommandSchema,

  init(config, presetId = "reset") {
    const presetState = buildStateFromPreset(config, presetId);
    if (presetState) return presetState;
    return {
      stepIndex: config.initialStepIndex,
      protocolRevision: config.protocolRevision,
      activePrimitive: config.activePrimitive,
      selectedErrorCaseId: config.errorCases[0]?.id ?? "",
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
      selectedBuiltinTaskId: config.builtinTasks[0]?.id ?? "",
      chosenBuiltinTool: config.builtinTasks[0]?.recommendedTool ?? "Grep",
      editAnchorUnique: true,
      activePreset: null,
      simplerViewActive: false,
      playing: false,
      focusTarget: null,
      recentActions: [],
    };
  },

  reduce(state, action, config) {
    const lastIndex = config.steps.length - 1;
    switch (action.type) {
      case "next":
        return {
          ...state,
          playing: false,
          stepIndex: Math.min(lastIndex, state.stepIndex + 1),
          recentActions: appendAction(state.recentActions, "next", undefined, action.atMs),
        };
      case "prev":
        return {
          ...state,
          playing: false,
          stepIndex: Math.max(0, state.stepIndex - 1),
          recentActions: appendAction(state.recentActions, "prev", undefined, action.atMs),
        };
      case "play":
        return { ...state, playing: true };
      case "pause":
        return { ...state, playing: false };
      case "tick": {
        if (!state.playing) return state;
        const nextStep = state.stepIndex + 1;
        return nextStep > lastIndex
          ? { ...state, playing: false }
          : { ...state, stepIndex: nextStep };
      }
      case "reset": {
        const next = buildStateFromPreset(config, "reset") ?? state;
        return {
          ...next,
          recentActions: appendAction(state.recentActions, "reset", "reset", action.atMs),
        };
      }
      case "loadPreset": {
        const next = buildStateFromPreset(config, action.presetId);
        if (!next) return state;
        return {
          ...next,
          simplerViewActive: state.simplerViewActive,
          recentActions: appendAction(
            state.recentActions,
            "loadPreset",
            action.presetId,
            action.atMs,
          ),
        };
      }
      case "setStep": {
        if (action.stepIndex < 0 || action.stepIndex > lastIndex) return state;
        return {
          ...state,
          playing: false,
          stepIndex: action.stepIndex,
          recentActions: appendAction(
            state.recentActions,
            "setStep",
            String(action.stepIndex),
            action.atMs,
          ),
        };
      }
      case "setProtocolRevision":
        return { ...state, protocolRevision: action.revision, activePreset: null };
      case "setPrimitive":
        return { ...state, activePrimitive: action.primitive, activePreset: null };
      case "selectErrorCase":
        return { ...state, selectedErrorCaseId: action.errorCaseId, activePreset: null };
      case "setFlag":
        return {
          ...state,
          [action.flag]: action.value,
          activePreset: null,
          recentActions: appendAction(state.recentActions, "setFlag", action.flag, action.atMs),
        };
      case "selectBuiltinTask":
        return { ...state, selectedBuiltinTaskId: action.taskId, activePreset: null };
      case "setChosenBuiltinTool":
        return { ...state, chosenBuiltinTool: action.tool, activePreset: null };
      case "highlight": {
        if (!config.nodes.some((n) => n.id === action.nodeId)) return state;
        return {
          ...state,
          focusTarget: { kind: "node", id: action.nodeId },
          recentActions: appendAction(state.recentActions, "highlight", action.nodeId, action.atMs),
        };
      }
      case "focusLines": {
        if (!config.files.some((f) => f.fileId === action.fileId)) return state;
        if (action.endLine < action.startLine) return state;
        return {
          ...state,
          focusTarget: {
            kind: "lines",
            id: `${action.fileId}:${action.startLine}-${action.endLine}`,
          },
        };
      }
      case "clearFocus":
        return { ...state, focusTarget: null };
      case "setSimplerView":
        return { ...state, simplerViewActive: action.active };
    }
  },

  applyTutorCommand(
    state,
    command: TutorWidgetCommand,
    config,
  ): TutorCommandResult<McpProtocolInspectorState> {
    const parsed = TutorWidgetCommandSchema.safeParse(command);
    if (!parsed.success) {
      return {
        nextState: state,
        label: "Rejected command",
        applied: false,
        reason: parsed.error.message,
      };
    }
    const cmd = parsed.data;
    switch (cmd.type) {
      case "highlightNode": {
        if (!config.nodes.some((n) => n.id === cmd.nodeId)) {
          return {
            nextState: state,
            label: "Unknown node",
            applied: false,
            reason: `Node "${cmd.nodeId}" not found`,
          };
        }
        return {
          nextState: {
            ...state,
            focusTarget: { kind: "node", id: cmd.nodeId },
            recentActions: appendAction(state.recentActions, "highlightNode", cmd.nodeId),
          },
          label: `Highlighted ${cmd.nodeId}`,
          applied: true,
        };
      }
      case "focusLineRange": {
        if (!config.files.some((f) => f.fileId === cmd.fileId)) {
          return {
            nextState: state,
            label: "Unknown file",
            applied: false,
            reason: `File "${cmd.fileId}" not found`,
          };
        }
        return {
          nextState: {
            ...state,
            focusTarget: { kind: "lines", id: `${cmd.fileId}:${cmd.startLine}-${cmd.endLine}` },
            recentActions: appendAction(
              state.recentActions,
              "focusLineRange",
              `${cmd.fileId}:${cmd.startLine}-${cmd.endLine}`,
            ),
          },
          label: `Focused ${cmd.fileId}:${cmd.startLine}-${cmd.endLine}`,
          applied: true,
        };
      }
      case "loadPreset": {
        const next = buildStateFromPreset(config, cmd.presetId);
        if (!next) {
          return {
            nextState: state,
            label: "Unknown preset",
            applied: false,
            reason: `Preset "${cmd.presetId}" not found`,
          };
        }
        return {
          nextState: {
            ...next,
            simplerViewActive: state.simplerViewActive,
            recentActions: appendAction(state.recentActions, "loadPreset", cmd.presetId),
          },
          label: `Loaded preset ${cmd.presetId}`,
          applied: true,
        };
      }
      case "setStep": {
        if (cmd.stepIndex < 0 || cmd.stepIndex >= config.steps.length) {
          return {
            nextState: state,
            label: "Step out of range",
            applied: false,
            reason: `Step ${cmd.stepIndex} out of range`,
          };
        }
        return {
          nextState: {
            ...state,
            playing: false,
            stepIndex: cmd.stepIndex,
            recentActions: appendAction(state.recentActions, "setStep", String(cmd.stepIndex)),
          },
          label: `Moved to step ${cmd.stepIndex + 1}`,
          applied: true,
        };
      }
      case "showSimplerView":
        return {
          nextState: { ...state, simplerViewActive: cmd.active },
          label: cmd.active ? "Opened Simpler View" : "Closed Simpler View",
          applied: true,
        };
      case "applyConfigPatch": {
        let next = state;
        for (const [key, value] of Object.entries(cmd.patch)) {
          if (BOOLEAN_FLAGS.has(key) && typeof value === "boolean") {
            next = { ...next, [key as BooleanStateFlag]: value, activePreset: null };
          } else if (
            key === "protocolRevision" &&
            typeof value === "string" &&
            MCP_PROTOCOL_REVISIONS.includes(value as McpProtocolRevision)
          ) {
            next = { ...next, protocolRevision: value as McpProtocolRevision, activePreset: null };
          } else if (
            key === "activePrimitive" &&
            typeof value === "string" &&
            MCP_PRIMITIVE_KINDS.includes(value as McpPrimitiveKind)
          ) {
            next = { ...next, activePrimitive: value as McpPrimitiveKind, activePreset: null };
          } else if (
            key === "chosenBuiltinTool" &&
            typeof value === "string" &&
            BUILTIN_TOOL_NAMES.includes(value as BuiltinToolName)
          ) {
            next = { ...next, chosenBuiltinTool: value as BuiltinToolName, activePreset: null };
          } else {
            return {
              nextState: state,
              label: "Invalid config patch",
              applied: false,
              reason: `Unsupported patch key "${key}" or value type`,
            };
          }
        }
        return {
          nextState: {
            ...next,
            recentActions: appendAction(state.recentActions, "applyConfigPatch", "patch"),
          },
          label: "Applied config patch",
          applied: true,
        };
      }
    }
  },

  serializeForTutor(state, config, mode: WidgetMode): WidgetStateSnapshot {
    const failures = evaluateCheckFailures(state, config);
    const scope = resolveMcpScopePrecedence({
      entries: config.scopeEntries,
      envValues: config.envValues,
      includeProjectScope: state.includeProjectScope,
      includeLocalOverride: state.includeLocalOverride,
      includeManagedOverride: state.includeManagedOverride,
      omitHttpType: state.omitHttpType,
      useHardcodedSecret: state.useHardcodedSecret,
      emptyStringEnvTrap: state.emptyStringEnvTrap,
    });
    const summary =
      `MCP ${state.protocolRevision}, ${state.activePrimitive}, scope=${scope.winner?.scope ?? "none"}, ${failures.length} failing.`.slice(
        0,
        320,
      );

    return {
      widgetId: config.widgetId,
      engineKind: "mcp-protocol-inspector",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary,
      metrics: {
        rev: state.protocolRevision,
        primitive: state.activePrimitive,
        scope: scope.winner?.scope ?? "none",
        issues: failures.length,
      },
      brokenInvariants: failures.slice(0, 4).map((f) => ({
        code: f.code,
        ...(f.targetId ? { targetId: f.targetId } : {}),
        message: f.message.slice(0, 120),
      })),
      diffFromInitial: computeDiffFromInitial(state, config),
      ...(state.focusTarget
        ? {
            focusTarget: {
              kind: state.focusTarget.kind,
              id: state.focusTarget.id.slice(0, 64),
            },
          }
        : {}),
      recentActions: state.recentActions.slice(-MAX_RECENT_ACTIONS),
      tutorPolicy: mode === "lesson" ? "full-coaching" : "disabled",
    };
  },

  evaluateGoal(state, goalSpec: BreakFixGoalSpec, config): GoalEvaluationResult {
    const failures = evaluateCheckFailures(state, config);
    const failingByCode = new Map(failures.map((f) => [f.code, f.message]));
    const diagnostics: string[] = [];
    for (const check of goalSpec.checks) {
      const msg = failingByCode.get(check.code);
      if (msg) {
        diagnostics.push(`${check.code}: ${msg}`);
      }
    }
    const passed = diagnostics.length === 0;
    const score =
      goalSpec.checks.length === 0
        ? 1
        : (goalSpec.checks.length - diagnostics.length) / goalSpec.checks.length;
    return { passed, score, diagnostics };
  },

  describeForA11y(state, config) {
    const failures = evaluateCheckFailures(state, config);
    const step = config.steps[state.stepIndex] ?? config.steps[0];
    return `MCP protocol inspector for ${config.scenarioLabel}. Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.title ?? ""}. Revision ${state.protocolRevision}, primitive ${state.activePrimitive}, ${failures.length} failing check${failures.length === 1 ? "" : "s"}.`;
  },

  listValidTargets(config): WidgetValidTargets {
    return {
      nodeIds: config.nodes.map((n) => n.id),
      fileIds: config.files.map((f) => f.fileId),
      presetIds: Object.keys(config.presets),
      maxStepIndex: config.steps.length - 1,
    };
  },
};
