/**
 * tool-schema-workbench — pure, deterministic WidgetEngine (ADR-0001).
 *
 * Powers live Zod validation, ACI description ambiguity diagnostics, role-scoped
 * tool-count/privilege checks, and the tool_choice / strict / extended thinking
 * compatibility matrix with zero framework or curriculum-schema imports.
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
  CLAUDE_MODEL_IDS,
  type ClaudeModelId,
  type ParsedToolDefinition,
  THINKING_MODES,
  type ThinkingMode,
  TOOL_CHOICE_TYPES,
  ToolCatalogSchema,
  type ToolChoiceCompatibilityResult,
  type ToolChoiceType,
  type ToolDiagnostic,
  type ToolSchemaWorkbenchAction,
  type ToolSchemaWorkbenchConfig,
  ToolSchemaWorkbenchConfigSchema,
  type ToolSchemaWorkbenchState,
  type WorkbenchRecordedAction,
} from "./schema";

const MAX_RECENT_ACTIONS = 5;

const FORCED_TOOL_REJECTING_MODELS: ReadonlySet<ClaudeModelId> = new Set([
  "claude-opus-5-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-mythos-5-2",
]);

const GENERIC_PARAM_NAMES = new Set(["data", "input", "payload", "obj", "item", "arg", "user"]);
const CATCH_ALL_TOOL_NAME_RE =
  /^(analyze_content|analyze_document|handle_request|do_task|process_data|manage_item|run_action|fetch_url)$/i;
const BOUNDARY_HINT_RE =
  /\b(do not use|don't use|instead|only when|use for|expects|returns|not for)\b/i;
const UNSUPPORTED_STRICT_REGEX_RE = /(\\[1-9]|\\b|\(\?=|\(\?!|\(\?<=|\(\?<!|\{\d{3,})/;

export interface ToolLintOptions {
  readonly mode: ToolSchemaWorkbenchConfig["mode"];
  readonly strictToolsRequired: boolean;
  readonly systemPromptKeywordConflict: boolean;
  readonly maxAllowedToolsPerAgent: number;
  readonly forbiddenRoleTools: readonly string[];
}

function findLineForTool(toolsJson: string, toolName: string): number {
  const lines = toolsJson.split("\n");
  const idx = lines.findIndex((line) => line.includes(`"${toolName}"`));
  return idx >= 0 ? idx + 1 : 1;
}

function tokenizeWords(input: string): Set<string> {
  const stop = new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "that",
    "this",
    "into",
    "tool",
    "use",
    "when",
  ]);
  const tokens = input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !stop.has(w));
  return new Set(tokens);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

function findNameOverlap(tools: readonly ParsedToolDefinition[]): [string, string] | null {
  for (let i = 0; i < tools.length; i += 1) {
    const left = tools[i];
    if (!left) continue;
    const leftParts = tokenizeWords(left.name);
    for (let j = i + 1; j < tools.length; j += 1) {
      const right = tools[j];
      if (!right) continue;
      const rightParts = tokenizeWords(right.name);
      const nameSim = jaccard(leftParts, rightParts);
      const descSim = jaccard(tokenizeWords(left.description), tokenizeWords(right.description));
      if (
        left.name.split("_")[0] === right.name.split("_")[0] &&
        (nameSim >= 0.3 || descSim >= 0.45)
      ) {
        return [left.name, right.name];
      }
      if (descSim >= 0.6) {
        return [left.name, right.name];
      }
    }
  }
  return null;
}

export function parseToolCatalogSafe(toolsJson: string): {
  readonly tools: readonly ParsedToolDefinition[] | null;
  readonly diagnostics: readonly ToolDiagnostic[];
} {
  let raw: unknown;
  try {
    raw = JSON.parse(toolsJson);
  } catch (err) {
    const detail = err instanceof Error ? err.message : "Invalid JSON syntax";
    return {
      tools: null,
      diagnostics: [
        {
          code: "JSON_SYNTAX_ERROR",
          severity: "error",
          message: `JSON syntax error: ${detail.slice(0, 120)}`,
          targetNodeId: "node_schemas",
          line: 1,
        },
      ],
    };
  }

  const parsed = ToolCatalogSchema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.slice(0, 4).map((issue) => ({
      code: "ZOD_SCHEMA_ERROR",
      severity: "error" as const,
      message: `${issue.path.join(".") || "root"}: ${issue.message}`,
      targetNodeId: "node_schemas",
      line: 1,
    }));
    return { tools: null, diagnostics: issues };
  }

  return { tools: parsed.data, diagnostics: [] };
}

/**
 * Runs live JSON + Zod validation, ACI ambiguity lint, role-scoping checks,
 * and late-2026 mutual-exclusion diagnostics against the editor buffer.
 */
export function lintToolCatalogJson(
  toolsJson: string,
  options: ToolLintOptions,
): readonly ToolDiagnostic[] {
  const { tools, diagnostics: parseDiags } = parseToolCatalogSafe(toolsJson);
  if (!tools) return parseDiags;

  const diagnostics: ToolDiagnostic[] = [];
  const seenNames = new Set<string>();

  for (const tool of tools) {
    const line = findLineForTool(toolsJson, tool.name);

    if (seenNames.has(tool.name)) {
      diagnostics.push({
        code: "DUPLICATE_TOOL_NAME",
        severity: "error",
        message: `Duplicate tool name "${tool.name}" breaks routing uniqueness.`,
        targetNodeId: "node_descriptions",
        line,
        toolName: tool.name,
      });
    }
    seenNames.add(tool.name);

    if (tool.description.trim().length < 55 || !BOUNDARY_HINT_RE.test(tool.description)) {
      diagnostics.push({
        code: "ACI_SPARSE_DESCRIPTION",
        severity: "error",
        message: `Tool "${tool.name}" needs richer description with inputs, outputs, and when NOT to use it.`,
        targetNodeId: "node_descriptions",
        line,
        toolName: tool.name,
      });
    }

    if (CATCH_ALL_TOOL_NAME_RE.test(tool.name)) {
      diagnostics.push({
        code: "ACI_OVERLAPPING_NAMES",
        severity: "error",
        message: `Tool "${tool.name}" is overly generic or unconstrained; rename or split into purpose-specific contracts.`,
        targetNodeId: "node_descriptions",
        line,
        toolName: tool.name,
      });
    }

    if (options.forbiddenRoleTools.includes(tool.name)) {
      diagnostics.push({
        code: "ROLE_TOOL_VIOLATION",
        severity: "error",
        message: `Tool "${tool.name}" falls outside this agent's role boundary and risks cross-role misuse.`,
        targetNodeId: "node_descriptions",
        line,
        toolName: tool.name,
      });
    }

    for (const [paramName, prop] of Object.entries(tool.input_schema.properties)) {
      if (GENERIC_PARAM_NAMES.has(paramName.toLowerCase())) {
        diagnostics.push({
          code: "ACI_GENERIC_PARAM",
          severity: "warning",
          message: `Parameter "${paramName}" on "${tool.name}" is ambiguous; prefer explicit names like document_id or user_id.`,
          targetNodeId: "node_schemas",
          line,
          toolName: tool.name,
        });
      }
      if (
        (options.strictToolsRequired || tool.strict) &&
        typeof prop.pattern === "string" &&
        UNSUPPORTED_STRICT_REGEX_RE.test(prop.pattern)
      ) {
        diagnostics.push({
          code: "STRICT_UNSUPPORTED_REGEX",
          severity: "error",
          message: `Pattern on "${tool.name}.${paramName}" uses regex features unsupported by strict structured decoding.`,
          targetNodeId: "node_schemas",
          line,
          toolName: tool.name,
        });
      }
    }

    if (
      (options.strictToolsRequired || tool.strict) &&
      tool.input_schema.additionalProperties !== false
    ) {
      diagnostics.push({
        code: "STRICT_ADDITIONAL_PROPERTIES",
        severity: "error",
        message: `Strict tool "${tool.name}" requires "additionalProperties": false on input_schema.`,
        targetNodeId: "node_schemas",
        line,
        toolName: tool.name,
      });
    }

    if (
      tool.strict === true &&
      tool.allowed_callers?.some((caller) => caller.includes("code_execution"))
    ) {
      diagnostics.push({
        code: "STRICT_CODE_EXECUTION_CONFLICT",
        severity: "error",
        message: `Tool "${tool.name}" cannot combine strict: true with code_execution in allowed_callers (HTTP 400).`,
        targetNodeId: "node_matrix",
        line,
        toolName: tool.name,
      });
    }

    if (tool.defer_loading === true && tool.cache_control) {
      diagnostics.push({
        code: "DEFER_CACHE_CONTROL_CONFLICT",
        severity: "error",
        message: `Tool "${tool.name}" cannot combine defer_loading: true with cache_control (HTTP 400).`,
        targetNodeId: "node_matrix",
        line,
        toolName: tool.name,
      });
    }
  }

  const overlap = findNameOverlap(tools);
  if (overlap && !diagnostics.some((d) => d.code === "ACI_OVERLAPPING_NAMES")) {
    diagnostics.push({
      code: "ACI_OVERLAPPING_NAMES",
      severity: "error",
      message: `Tools "${overlap[0]}" and "${overlap[1]}" overlap in name or description and risk misrouting.`,
      targetNodeId: "node_descriptions",
      line: findLineForTool(toolsJson, overlap[0]),
    });
  }

  if (tools.length > options.maxAllowedToolsPerAgent) {
    diagnostics.push({
      code: "TOOL_OVERLOAD",
      severity: "error",
      message: `Agent has ${tools.length} tools (recommended cap: ${options.maxAllowedToolsPerAgent}). Scope per role or use Tool Search.`,
      targetNodeId: "node_schemas",
      line: 1,
    });
  }

  if (options.systemPromptKeywordConflict) {
    diagnostics.push({
      code: "PROMPT_KEYWORD_CONFLICT",
      severity: "error",
      message:
        "System prompt contains keyword-sensitive wording that overrides tool descriptions and hijacks routing.",
      targetNodeId: "node_prompt",
      line: 1,
    });
  }

  return diagnostics;
}

export function evaluateToolChoiceCompatibility(params: {
  readonly modelId: ClaudeModelId;
  readonly thinkingMode: ThinkingMode;
  readonly toolChoiceType: ToolChoiceType;
  readonly disableParallelToolUse: boolean;
  readonly hasStrictTool: boolean;
}): ToolChoiceCompatibilityResult {
  const isForced = params.toolChoiceType === "any" || params.toolChoiceType === "tool";

  if (isForced && FORCED_TOOL_REJECTING_MODELS.has(params.modelId)) {
    return {
      status: "error_400",
      httpStatus: 400,
      headline: `HTTP 400 invalid_request_error on ${params.modelId}`,
      message: `Forced tool_choice ("${params.toolChoiceType}") is rejected with HTTP 400 on Claude Opus 5.5, Sonnet 5.5, Fable 5.1-5.2, and Mythos 5.1-5.2. Use tool_choice: "auto" with clear instructions and strict schemas.`,
    };
  }

  if (isForced && params.thinkingMode === "enabled") {
    return {
      status: "error_400",
      httpStatus: 400,
      headline: "HTTP 400: manual extended thinking rejects forced tool_choice",
      message: `Manual extended thinking (thinking: "enabled") only allows tool_choice "auto" or "none", not "${params.toolChoiceType}". Switch to "auto" or disable manual thinking.`,
    };
  }

  if (isForced && params.thinkingMode === "adaptive") {
    return {
      status: "warning",
      httpStatus: 200,
      headline: `Forced "${params.toolChoiceType}" skips thinking on ${params.modelId}`,
      message:
        "Allowed on this model, but forced tool_choice skips thinking (no thinking block emitted). Prefer auto when reasoning before tool calls matters.",
    };
  }

  if (params.toolChoiceType === "none" && params.disableParallelToolUse) {
    return {
      status: "warning",
      httpStatus: 200,
      headline: "disable_parallel_tool_use has no effect with tool_choice: none",
      message: "Remove disable_parallel_tool_use when all tool calls are disabled.",
    };
  }

  const parallelNote = params.disableParallelToolUse
    ? params.toolChoiceType === "auto"
      ? "At most 1 tool call per turn (text still allowed)."
      : "Exactly 1 tool call per turn."
    : "Parallel tool calls allowed.";
  const strictNote = params.hasStrictTool ? " Strict schema decoding active." : "";

  return {
    status: "ok",
    httpStatus: 200,
    headline: `Compatible: ${params.modelId} + ${params.toolChoiceType}`,
    message: `${parallelNote}${strictNote} Place disable_parallel_tool_use inside tool_choice, never at top level.`,
  };
}

function appendAction(
  actions: readonly WorkbenchRecordedAction[],
  type: string,
  target: string | undefined,
  atMs?: number,
): readonly WorkbenchRecordedAction[] {
  const entry: WorkbenchRecordedAction = {
    type,
    ...(target ? { target } : {}),
    atMs: atMs ?? actions.length * 1000,
  };
  return [...actions, entry].slice(-MAX_RECENT_ACTIONS);
}

function buildStateFromPreset(
  config: ToolSchemaWorkbenchConfig,
  presetId: string,
): ToolSchemaWorkbenchState | null {
  const preset = config.presets[presetId];
  if (!preset) return null;
  return {
    stepIndex: preset.stepIndex,
    toolsJson: preset.toolsJson,
    systemPromptKeywordConflict: preset.systemPromptKeywordConflict,
    modelId: preset.modelId,
    thinkingMode: preset.thinkingMode,
    toolChoiceType: preset.toolChoiceType,
    forcedToolName: preset.forcedToolName ?? config.forcedToolName ?? null,
    disableParallelToolUse: preset.disableParallelToolUse,
    strictToolsRequired: preset.strictToolsRequired,
    activePreset: presetId,
    simplerViewActive: false,
    playing: false,
    focusTarget: null,
    recentActions: [],
  };
}

function hasStrictToolInCatalog(toolsJson: string, fallback: boolean): boolean {
  const { tools } = parseToolCatalogSafe(toolsJson);
  if (!tools) return fallback;
  return tools.some((t) => t.strict === true) || fallback;
}

function evaluateCheckFailures(
  state: ToolSchemaWorkbenchState,
  config: ToolSchemaWorkbenchConfig,
): readonly { readonly code: string; readonly targetId?: string; readonly message: string }[] {
  const diags = lintToolCatalogJson(state.toolsJson, {
    mode: config.mode,
    strictToolsRequired: state.strictToolsRequired,
    systemPromptKeywordConflict: state.systemPromptKeywordConflict,
    maxAllowedToolsPerAgent: config.maxAllowedToolsPerAgent,
    forbiddenRoleTools: config.forbiddenRoleTools,
  });
  const compat = evaluateToolChoiceCompatibility({
    modelId: state.modelId,
    thinkingMode: state.thinkingMode,
    toolChoiceType: state.toolChoiceType,
    disableParallelToolUse: state.disableParallelToolUse,
    hasStrictTool: hasStrictToolInCatalog(state.toolsJson, state.strictToolsRequired),
  });

  const failures: { code: string; targetId?: string; message: string }[] = [];
  if (
    diags.some(
      (d) =>
        d.code === "JSON_SYNTAX_ERROR" ||
        d.code === "ZOD_SCHEMA_ERROR" ||
        d.code === "STRICT_ADDITIONAL_PROPERTIES" ||
        d.code === "STRICT_UNSUPPORTED_REGEX" ||
        d.code === "STRICT_CODE_EXECUTION_CONFLICT" ||
        d.code === "DEFER_CACHE_CONTROL_CONFLICT",
    )
  ) {
    failures.push({
      code: "ZOD_VALID_SCHEMA",
      targetId: "node_schemas",
      message: "Tool JSON fails schema or strict mutual-exclusion rules.",
    });
  }
  if (diags.some((d) => d.code === "ACI_OVERLAPPING_NAMES" || d.code === "DUPLICATE_TOOL_NAME")) {
    failures.push({
      code: "ACI_NO_OVERLAP",
      targetId: "node_descriptions",
      message: "Overlapping, duplicate, or generic tool names remain.",
    });
  }
  if (diags.some((d) => d.code === "ACI_SPARSE_DESCRIPTION")) {
    failures.push({
      code: "ACI_RICH_DESCRIPTIONS",
      targetId: "node_descriptions",
      message: "One or more tool descriptions lack boundary guidance.",
    });
  }
  if (diags.some((d) => d.code === "TOOL_OVERLOAD" || d.code === "ROLE_TOOL_VIOLATION")) {
    failures.push({
      code: "ROLE_SCOPED_TOOLS",
      targetId: "node_descriptions",
      message: "Agent holds too many tools or forbidden cross-role tools.",
    });
  }
  if (diags.some((d) => d.code === "PROMPT_KEYWORD_CONFLICT")) {
    failures.push({
      code: "NO_PROMPT_CONFLICT",
      targetId: "node_prompt",
      message: "System prompt keyword wording overrides tool descriptions.",
    });
  }
  if (compat.status === "error_400") {
    failures.push({
      code: "TOOL_CHOICE_COMPAT",
      targetId: "node_matrix",
      message: compat.headline.slice(0, 120),
    });
  }
  return failures;
}

function getToolCount(toolsJson: string): number {
  const parsed = parseToolCatalogSafe(toolsJson);
  return parsed.tools ? parsed.tools.length : 0;
}

function computeDiffFromInitial(
  state: ToolSchemaWorkbenchState,
  config: ToolSchemaWorkbenchConfig,
): { field: string; from: string; to: string }[] {
  const initial = buildStateFromPreset(config, "reset");
  if (!initial) return [];
  const diffs: { field: string; from: string; to: string }[] = [];
  if (state.modelId !== initial.modelId) {
    diffs.push({ field: "modelId", from: initial.modelId, to: state.modelId });
  }
  if (state.toolChoiceType !== initial.toolChoiceType) {
    diffs.push({ field: "toolChoice", from: initial.toolChoiceType, to: state.toolChoiceType });
  }
  if (state.thinkingMode !== initial.thinkingMode) {
    diffs.push({ field: "thinking", from: initial.thinkingMode, to: state.thinkingMode });
  }
  if (state.systemPromptKeywordConflict !== initial.systemPromptKeywordConflict) {
    diffs.push({
      field: "promptConflict",
      from: String(initial.systemPromptKeywordConflict),
      to: String(state.systemPromptKeywordConflict),
    });
  }
  if (state.toolsJson !== initial.toolsJson) {
    diffs.push({
      field: "toolCount",
      from: String(getToolCount(initial.toolsJson)),
      to: String(getToolCount(state.toolsJson)),
    });
  }
  return diffs.slice(0, 4);
}

export const engine: WidgetEngine<
  ToolSchemaWorkbenchConfig,
  ToolSchemaWorkbenchState,
  ToolSchemaWorkbenchAction
> = {
  kind: "tool-schema-workbench",
  configSchema: ToolSchemaWorkbenchConfigSchema,
  commandSchema: TutorWidgetCommandSchema,

  init(config, presetId = "reset") {
    const presetState = buildStateFromPreset(config, presetId);
    if (presetState) return presetState;
    return {
      stepIndex: config.initialStepIndex,
      toolsJson: config.toolsJson,
      systemPromptKeywordConflict: false,
      modelId: config.modelId,
      thinkingMode: config.thinkingMode,
      toolChoiceType: config.toolChoiceType,
      forcedToolName: config.forcedToolName ?? null,
      disableParallelToolUse: config.disableParallelToolUse,
      strictToolsRequired: config.strictToolsRequired,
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
      case "setToolsJson":
        return {
          ...state,
          toolsJson: action.toolsJson,
          activePreset: null,
          recentActions: appendAction(state.recentActions, "editTools", "tools.json", action.atMs),
        };
      case "setSystemPromptConflict":
        return {
          ...state,
          systemPromptKeywordConflict: action.active,
          activePreset: null,
          recentActions: appendAction(
            state.recentActions,
            "setPromptConflict",
            String(action.active),
            action.atMs,
          ),
        };
      case "setModel":
        return {
          ...state,
          modelId: action.modelId,
          activePreset: null,
          recentActions: appendAction(state.recentActions, "setModel", action.modelId, action.atMs),
        };
      case "setThinkingMode":
        return {
          ...state,
          thinkingMode: action.thinkingMode,
          activePreset: null,
          recentActions: appendAction(
            state.recentActions,
            "setThinking",
            action.thinkingMode,
            action.atMs,
          ),
        };
      case "setToolChoice":
        return {
          ...state,
          toolChoiceType: action.toolChoiceType,
          activePreset: null,
          recentActions: appendAction(
            state.recentActions,
            "setToolChoice",
            action.toolChoiceType,
            action.atMs,
          ),
        };
      case "setForcedToolName":
        return {
          ...state,
          forcedToolName: action.toolName,
          activePreset: null,
        };
      case "setDisableParallel":
        return {
          ...state,
          disableParallelToolUse: action.active,
          activePreset: null,
        };
      case "setStrictRequired":
        return {
          ...state,
          strictToolsRequired: action.active,
          activePreset: null,
        };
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
          recentActions: appendAction(
            state.recentActions,
            "focusLines",
            `${action.fileId}:${action.startLine}-${action.endLine}`,
            action.atMs,
          ),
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
  ): TutorCommandResult<ToolSchemaWorkbenchState> {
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
        const file = config.files.find((f) => f.fileId === cmd.fileId);
        if (!file) {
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
            reason: `Step ${cmd.stepIndex} out of bounds`,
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
          if (key === "systemPromptKeywordConflict" && typeof value === "boolean") {
            next = { ...next, systemPromptKeywordConflict: value, activePreset: null };
          } else if (key === "disableParallelToolUse" && typeof value === "boolean") {
            next = { ...next, disableParallelToolUse: value, activePreset: null };
          } else if (key === "strictToolsRequired" && typeof value === "boolean") {
            next = { ...next, strictToolsRequired: value, activePreset: null };
          } else if (
            key === "modelId" &&
            typeof value === "string" &&
            CLAUDE_MODEL_IDS.includes(value as ClaudeModelId)
          ) {
            next = { ...next, modelId: value as ClaudeModelId, activePreset: null };
          } else if (
            key === "thinkingMode" &&
            typeof value === "string" &&
            THINKING_MODES.includes(value as ThinkingMode)
          ) {
            next = { ...next, thinkingMode: value as ThinkingMode, activePreset: null };
          } else if (
            key === "toolChoiceType" &&
            typeof value === "string" &&
            TOOL_CHOICE_TYPES.includes(value as ToolChoiceType)
          ) {
            next = { ...next, toolChoiceType: value as ToolChoiceType, activePreset: null };
          } else if (key === "forcedToolName" && (typeof value === "string" || value === null)) {
            next = { ...next, forcedToolName: value, activePreset: null };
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
    const compat = evaluateToolChoiceCompatibility({
      modelId: state.modelId,
      thinkingMode: state.thinkingMode,
      toolChoiceType: state.toolChoiceType,
      disableParallelToolUse: state.disableParallelToolUse,
      hasStrictTool: hasStrictToolInCatalog(state.toolsJson, state.strictToolsRequired),
    });
    const toolCount = getToolCount(state.toolsJson);
    const summary =
      `${toolCount} tools, ${state.modelId}, ${state.toolChoiceType}/${state.thinkingMode}, ${failures.length} failing (${compat.status}).`.slice(
        0,
        320,
      );

    return {
      widgetId: config.widgetId,
      engineKind: "tool-schema-workbench",
      mode,
      stepIndex: state.stepIndex,
      totalSteps: config.steps.length,
      activePreset: state.activePreset,
      simplerViewActive: state.simplerViewActive,
      summary,
      metrics: {
        tools: toolCount,
        model: state.modelId,
        choice: state.toolChoiceType,
        http: compat.httpStatus,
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
      const failureMessage = failingByCode.get(check.code);
      if (failureMessage) {
        diagnostics.push(`${check.code}: ${failureMessage}`);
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
    return `Tool schema workbench for ${config.scenarioLabel}. Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.title ?? ""}. Model ${state.modelId}, thinking ${state.thinkingMode}, tool_choice ${state.toolChoiceType}. ${getToolCount(state.toolsJson)} tools configured with ${failures.length} failing check${failures.length === 1 ? "" : "s"}.`;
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
