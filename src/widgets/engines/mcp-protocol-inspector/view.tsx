"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  XCircle,
} from "lucide-react";
import { useEffect } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import {
  buildWireFrame,
  evaluateBuiltinSelection,
  evaluateErrorRoute,
  resolveMcpScopePrecedence,
} from "./engine";
import {
  BUILTIN_TOOL_NAMES,
  type BuiltinToolName,
  MCP_PRIMITIVE_KINDS,
  MCP_PROTOCOL_REVISIONS,
  type McpProtocolInspectorConfig,
  type McpProtocolInspectorState,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

export function McpProtocolInspectorView(props: WidgetViewProps) {
  const config = props.config as McpProtocolInspectorConfig;
  const state = useWidgetState<McpProtocolInspectorState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const lastIndex = config.steps.length - 1;
  const focusNodeId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;

  const selectedErrorCase =
    config.errorCases.find((c) => c.id === state.selectedErrorCaseId) ?? config.errorCases[0];
  const errorRoute = selectedErrorCase
    ? evaluateErrorRoute(selectedErrorCase, {
        useStructuredErrors: state.useStructuredErrors,
        conflateEmptyAsError: state.conflateEmptyAsError,
        enableLocalRetry: state.enableLocalRetry,
      })
    : null;

  const scopeResolved = resolveMcpScopePrecedence({
    entries: config.scopeEntries,
    envValues: config.envValues,
    includeProjectScope: state.includeProjectScope,
    includeLocalOverride: state.includeLocalOverride,
    includeManagedOverride: state.includeManagedOverride,
    omitHttpType: state.omitHttpType,
    useHardcodedSecret: state.useHardcodedSecret,
    emptyStringEnvTrap: state.emptyStringEnvTrap,
  });

  const wireFrame = buildWireFrame(state.protocolRevision, state.activePrimitive);
  const activePrimitiveDef =
    config.primitives.find((p) => p.kind === state.activePrimitive) ?? config.primitives[0];

  const selectedTask =
    config.builtinTasks.find((t) => t.id === state.selectedBuiltinTaskId) ?? config.builtinTasks[0];
  const builtinResult = selectedTask
    ? evaluateBuiltinSelection({
        task: selectedTask,
        chosenTool: state.chosenBuiltinTool,
        editAnchorUnique: state.editAnchorUnique,
      })
    : null;

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      data-testid="mcp-protocol-inspector"
      aria-label={props.title}
    >
      <div className="space-y-1">
        <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
          Widget · {config.scenarioLabel}
        </p>
        <h2 className="font-display text-xl text-[var(--ink-primary)]">{props.title}</h2>
      </div>

      {state.simplerViewActive ? (
        <div
          data-testid="widget-simpler-banner"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)]"
        >
          <span>{props.simplerViewSummary}</span>
          <button type="button" className={BUTTON_QUIET} onClick={() => exitSimplerView()}>
            Full view
          </button>
        </div>
      ) : null}

      <PresetBar presets={props.presets} />

      {/* Node Strip */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Inspector stages">
        {config.nodes.map((node) => {
          const isStepNode = step?.nodeId === node.id;
          const isFocused = focusNodeId === node.id;
          return (
            <li key={node.id}>
              <button
                type="button"
                data-testid={`node-${node.id}`}
                data-active={isStepNode}
                data-focused={isFocused}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`w-full rounded-[var(--radius-sm)] border px-2.5 py-2 text-left transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                    : isStepNode
                      ? "border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                }`}
              >
                <span className="block font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                  {node.role}
                </span>
                <span className="block text-xs font-medium text-[var(--ink-primary)]">
                  {node.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {/* Stepper Controls */}
      <fieldset
        aria-label="Playback"
        className="m-0 flex min-w-0 flex-wrap items-center gap-2 border-0 p-0"
      >
        <button
          type="button"
          className={BUTTON_QUIET}
          onClick={() => dispatch({ type: "prev" })}
          disabled={state.stepIndex === 0}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </button>
        <button
          type="button"
          className={BUTTON_PRIMARY}
          aria-pressed={state.playing}
          onClick={() => dispatch({ type: state.playing ? "pause" : "play" })}
        >
          {state.playing ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {state.playing ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          className={BUTTON_QUIET}
          onClick={() => dispatch({ type: "next" })}
          disabled={state.stepIndex === lastIndex}
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <span className="font-metrics ml-auto text-xs tabular-nums text-[var(--ink-muted)]">
          Step {state.stepIndex + 1}/{config.steps.length}: {step?.title ?? ""}
        </span>
      </fieldset>

      {step ? (
        <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">{step.title}:</strong> {step.summary}
        </div>
      ) : null}

      {/* Primitives & Wire Frame Inspector */}
      {config.mode === "config_and_primitives" ? (
        <>
          <section
            aria-label="MCP primitives"
            className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                MCP Primitives
              </h3>
              <fieldset className="m-0 flex gap-1 border-0 p-0" aria-label="Choose MCP primitive">
                {MCP_PRIMITIVE_KINDS.map((kind) => (
                  <button
                    key={kind}
                    type="button"
                    data-testid={`primitive-${kind}`}
                    aria-pressed={state.activePrimitive === kind}
                    onClick={() => dispatch({ type: "setPrimitive", primitive: kind })}
                    className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 capitalize ${
                      state.activePrimitive === kind
                        ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                        : ""
                    }`}
                  >
                    {kind}
                  </button>
                ))}
              </fieldset>
            </div>
            {activePrimitiveDef ? (
              <div className="space-y-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5 text-xs">
                <p className="font-mono text-[var(--accent-sand)]">{activePrimitiveDef.title}</p>
                <p className="text-[var(--ink-secondary)]">{activePrimitiveDef.summary}</p>
                <pre className="overflow-x-auto font-mono text-[11px] text-[var(--ink-muted)]">
                  {activePrimitiveDef.samplePayload}
                </pre>
              </div>
            ) : null}
          </section>

          <section
            aria-label="MCP scope precedence"
            className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                .mcp.json Scope Precedence (whole entry wins)
              </h3>
              <span
                data-testid="scope-winner"
                className="font-metrics rounded-[var(--radius-sm)] border border-[var(--accent-sand-dim)]/60 px-2 py-0.5 text-[11px] text-[var(--accent-sand)]"
              >
                Winner: {scopeResolved.winner?.scope ?? "none"}
              </span>
            </div>

            <div className="flex flex-wrap gap-3 text-xs text-[var(--ink-secondary)]">
              {(
                [
                  ["includeProjectScope", "Project (.mcp.json)"],
                  ["includeLocalOverride", "Local (~/.claude.json project)"],
                  ["includeManagedOverride", "Managed (enterprise)"],
                  ["useHardcodedSecret", "Hardcoded token trap"],
                  ["omitHttpType", 'Omit "type": "http" trap'],
                  ["emptyStringEnvTrap", 'Empty-string VAR="" trap'],
                  ["exposeResourcesCatalog", "Expose MCP Resources catalog"],
                ] as const
              ).map(([flag, label]) => (
                <label key={flag} className="flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    data-testid={`flag-${flag}`}
                    checked={state[flag]}
                    onChange={(e) =>
                      dispatch({ type: "setFlag", flag, value: e.currentTarget.checked })
                    }
                    className="accent-[var(--accent-sand)]"
                  />
                  {label}
                </label>
              ))}
            </div>

            <p className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-secondary)]">
              Authorization: {scopeResolved.expandedAuthHeader}
            </p>

            {scopeResolved.diagnostics.length > 0 ? (
              <ul className="space-y-1">
                {scopeResolved.diagnostics.map((d) => (
                  <li
                    key={d.code}
                    className={`flex items-start gap-2 rounded-[var(--radius-sm)] border px-2.5 py-1 text-xs ${
                      d.severity === "error"
                        ? "border-[var(--status-coral)]/50 text-[var(--status-coral)]"
                        : "border-[var(--status-amber)]/50 text-[var(--status-amber)]"
                    }`}
                  >
                    {d.severity === "error" ? (
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-[var(--ink-secondary)]">
                      <strong className="font-mono text-[11px] text-[var(--ink-primary)]">
                        {d.code}
                      </strong>{" "}
                      — {d.message}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-[var(--status-emerald)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Scope precedence, env expansion, and transport config are valid.
              </p>
            )}
          </section>

          <section
            aria-label="MCP wire frame comparison"
            data-testid="wire-frame-panel"
            className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Wire Frames ({wireFrame.revision})
              </h3>
              <fieldset className="m-0 flex gap-1 border-0 p-0" aria-label="Protocol revision">
                {MCP_PROTOCOL_REVISIONS.map((rev) => (
                  <button
                    key={rev}
                    type="button"
                    data-testid={`rev-${rev}`}
                    aria-pressed={state.protocolRevision === rev}
                    onClick={() => dispatch({ type: "setProtocolRevision", revision: rev })}
                    className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 font-mono ${
                      state.protocolRevision === rev
                        ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                        : ""
                    }`}
                  >
                    {rev}
                  </button>
                ))}
              </fieldset>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">
              {wireFrame.sessionModel} · Discovery:{" "}
              <code className="font-mono text-[var(--accent-sand)]">
                {wireFrame.discoveryMethod}
              </code>{" "}
              · Not-found code:{" "}
              <code className="font-mono text-[var(--accent-sand)]">
                {wireFrame.notFoundErrorCode}
              </code>
            </p>
            <div className="grid gap-2 md:grid-cols-2">
              <pre className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] leading-[1.45] text-[var(--ink-secondary)]">
                {wireFrame.requestJson}
              </pre>
              <pre className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-2.5 font-mono text-[11px] leading-[1.45] text-[var(--ink-primary)]">
                {wireFrame.responseJson}
              </pre>
            </div>
          </section>
        </>
      ) : null}

      {/* isError vs Empty Result Router */}
      {config.mode === "error_routing" ? (
        <section
          aria-label="MCP isError vs valid empty-result router"
          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              isError &amp; Recovery Router
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {config.errorCases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  data-testid={`error-case-${c.id}`}
                  aria-pressed={state.selectedErrorCaseId === c.id}
                  onClick={() => dispatch({ type: "selectErrorCase", errorCaseId: c.id })}
                  className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 ${
                    state.selectedErrorCaseId === c.id
                      ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                      : ""
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-[var(--ink-secondary)]">
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                data-testid="flag-useStructuredErrors"
                checked={state.useStructuredErrors}
                onChange={(e) =>
                  dispatch({
                    type: "setFlag",
                    flag: "useStructuredErrors",
                    value: e.currentTarget.checked,
                  })
                }
                className="accent-[var(--accent-sand)]"
              />
              Structured errorCategory / isRetryable
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                data-testid="flag-conflateEmptyAsError"
                checked={state.conflateEmptyAsError}
                onChange={(e) =>
                  dispatch({
                    type: "setFlag",
                    flag: "conflateEmptyAsError",
                    value: e.currentTarget.checked,
                  })
                }
                className="accent-[var(--accent-sand)]"
              />
              Conflate 0 matches as isError: true
            </label>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                data-testid="flag-enableLocalRetry"
                checked={state.enableLocalRetry}
                onChange={(e) =>
                  dispatch({
                    type: "setFlag",
                    flag: "enableLocalRetry",
                    value: e.currentTarget.checked,
                  })
                }
                className="accent-[var(--accent-sand)]"
              />
              Bounded local retry for transient errors
            </label>
          </div>

          {errorRoute ? (
            <div
              data-testid="error-route-output"
              data-action={errorRoute.action}
              className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong className="text-[var(--ink-primary)]">{errorRoute.headline}</strong>
                <span
                  className={`font-metrics rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] ${
                    errorRoute.action === "false_retry_storm" ||
                    errorRoute.action === "blind_retry_loop"
                      ? "border-[var(--status-coral)]/60 text-[var(--status-coral)]"
                      : "border-[var(--status-emerald)]/60 text-[var(--status-emerald)]"
                  }`}
                >
                  isError: {String(errorRoute.effectiveIsError)}
                </span>
              </div>
              <p className="text-[var(--ink-secondary)]">{errorRoute.detail}</p>
              <pre className="overflow-x-auto font-mono text-[11px] leading-[1.45] text-[var(--ink-muted)]">
                {errorRoute.wireJson}
              </pre>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Built-in Tool Selector */}
      {config.mode === "builtin_selection" && selectedTask ? (
        <section
          aria-label="Built-in tool selection"
          className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
        >
          <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Built-In Tool Router (Read / Write / Edit / Bash / Grep / Glob)
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {config.builtinTasks.map((t) => (
              <button
                key={t.id}
                type="button"
                data-testid={`task-${t.id}`}
                aria-pressed={state.selectedBuiltinTaskId === t.id}
                onClick={() => dispatch({ type: "selectBuiltinTask", taskId: t.id })}
                className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 ${
                  state.selectedBuiltinTaskId === t.id
                    ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                    : ""
                }`}
              >
                {t.recommendedTool} case
              </button>
            ))}
          </div>
          <p className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)]">
            {selectedTask.prompt}
          </p>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2 text-[var(--ink-muted)]">
              Selected tool
              <select
                data-testid="select-builtin-tool"
                value={state.chosenBuiltinTool}
                onChange={(e) =>
                  dispatch({
                    type: "setChosenBuiltinTool",
                    tool: e.currentTarget.value as BuiltinToolName,
                  })
                }
                className="rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
              >
                {BUILTIN_TOOL_NAMES.map((tool) => (
                  <option key={tool} value={tool}>
                    {tool}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                data-testid="flag-editAnchorUnique"
                checked={state.editAnchorUnique}
                onChange={(e) =>
                  dispatch({
                    type: "setFlag",
                    flag: "editAnchorUnique",
                    value: e.currentTarget.checked,
                  })
                }
                className="accent-[var(--accent-sand)]"
              />
              Edit anchor is unique
            </label>
          </div>
          {builtinResult ? (
            <p
              data-testid="builtin-result"
              data-passed={builtinResult.passed}
              className={`rounded-[var(--radius-sm)] border bg-[var(--bg-canvas)] px-3 py-2 text-xs ${
                builtinResult.passed
                  ? "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]"
                  : "border-[var(--status-coral)]/50 text-[var(--status-coral)]"
              }`}
            >
              {builtinResult.message}
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Dated Runtime Notes */}
      {config.runtimeNotes.length > 0 ? (
        <aside
          data-testid="widget-runtime-note"
          aria-label="MCP runtime notes"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)]/50 bg-[var(--bg-surface)] px-3 py-2.5 text-xs"
        >
          {config.runtimeNotes.map((note) => (
            <div key={note.id} className="space-y-0.5">
              <p className="font-metrics text-[11px] uppercase tracking-[0.05em] text-[var(--accent-sand-dim)]">
                Runtime Note · {note.id} · verified {note.verifiedAt}
              </p>
              <p className="font-medium text-[var(--ink-primary)]">{note.title}</p>
              <p className="leading-[1.5] text-[var(--ink-secondary)]">{note.summary}</p>
            </div>
          ))}
        </aside>
      ) : null}

      <BreakFixPanel goalSpec={props.goalSpec} skipToTestHref={props.skipToTestHref} />
    </section>
  );
}
