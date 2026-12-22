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
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useEffect } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import {
  evaluateToolChoiceCompatibility,
  lintToolCatalogJson,
  parseToolCatalogSafe,
} from "./engine";
import {
  CLAUDE_MODEL_IDS,
  type ClaudeModelId,
  THINKING_MODES,
  type ThinkingMode,
  TOOL_CHOICE_TYPES,
  type ToolChoiceType,
  type ToolSchemaWorkbenchConfig,
  type ToolSchemaWorkbenchState,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const LazyCodeMirrorEditor = lazy(() => import("./codemirror-editor"));

function parseFocusedLines(id: string | undefined): { startLine: number; endLine: number } | null {
  if (!id) return null;
  const match = /:(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { startLine: Number(match[1]), endLine: Number(match[2]) };
}

class EditorErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Plain textarea fallback renders cleanly
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function ToolSchemaWorkbenchView(props: WidgetViewProps) {
  const config = props.config as ToolSchemaWorkbenchConfig;
  const state = useWidgetState<ToolSchemaWorkbenchState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const lastIndex = config.steps.length - 1;
  const diagnostics = lintToolCatalogJson(state.toolsJson, {
    mode: config.mode,
    strictToolsRequired: state.strictToolsRequired,
    systemPromptKeywordConflict: state.systemPromptKeywordConflict,
    maxAllowedToolsPerAgent: config.maxAllowedToolsPerAgent,
    forbiddenRoleTools: config.forbiddenRoleTools,
  });
  const { tools } = parseToolCatalogSafe(state.toolsJson);
  const hasStrict = (tools?.some((t) => t.strict === true) ?? false) || state.strictToolsRequired;
  const compat = evaluateToolChoiceCompatibility({
    modelId: state.modelId,
    thinkingMode: state.thinkingMode,
    toolChoiceType: state.toolChoiceType,
    disableParallelToolUse: state.disableParallelToolUse,
    hasStrictTool: hasStrict,
  });

  const errorTargets = new Set(
    diagnostics.filter((d) => d.severity === "error").map((d) => d.targetNodeId),
  );
  if (compat.status === "error_400") errorTargets.add("node_matrix");

  const focusNodeId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

  const textareaFallback = (
    <textarea
      aria-label="Tool definitions JSON editor"
      data-testid="tool-editor-fallback"
      value={state.toolsJson}
      onChange={(e) => dispatch({ type: "setToolsJson", toolsJson: e.currentTarget.value })}
      rows={10}
      className="w-full rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3 font-mono text-xs leading-[1.5] text-[var(--ink-primary)]"
    />
  );

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      data-testid="tool-schema-workbench"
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

      {/* Stage / Node Strip */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Workbench stages">
        {config.nodes.map((node) => {
          const isStepNode = step?.nodeId === node.id;
          const isFocused = focusNodeId === node.id;
          const hasError = errorTargets.has(node.id);
          return (
            <li key={node.id}>
              <button
                type="button"
                data-testid={`node-${node.id}`}
                data-active={isStepNode}
                data-focused={isFocused}
                data-broken={hasError}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`w-full rounded-[var(--radius-sm)] border px-2.5 py-2 text-left transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                    : hasError
                      ? "border-[var(--status-coral)]/60 bg-[var(--bg-surface)]"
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
        data-testid="playback-controls"
      >
        <button
          type="button"
          className={BUTTON_QUIET}
          data-testid="step-prev"
          onClick={() => dispatch({ type: "prev" })}
          disabled={state.stepIndex === 0}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </button>
        <button
          type="button"
          className={BUTTON_PRIMARY}
          data-testid="play-pause"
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
          data-testid="step-next"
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

      {/* Structured Tool Editor (Lazy CodeMirror 6) */}
      <section
        aria-label="Tool definitions editor"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Tool Definitions (CodeMirror 6 + Live Zod Lint)
          </h3>
          <span className="font-metrics text-xs text-[var(--ink-secondary)]">
            {tools?.length ?? 0} / {config.maxAllowedToolsPerAgent} max ·{" "}
            {config.roleConstraintLabel}
          </span>
        </div>

        <EditorErrorBoundary fallback={textareaFallback}>
          <Suspense fallback={textareaFallback}>
            <LazyCodeMirrorEditor
              value={state.toolsJson}
              mode={config.mode}
              systemPromptKeywordConflict={state.systemPromptKeywordConflict}
              strictToolsRequired={state.strictToolsRequired}
              maxAllowedToolsPerAgent={config.maxAllowedToolsPerAgent}
              forbiddenRoleTools={config.forbiddenRoleTools}
              focusedLines={focusedLines}
              onChange={(nextJson) => dispatch({ type: "setToolsJson", toolsJson: nextJson })}
            />
          </Suspense>
        </EditorErrorBoundary>

        {/* System prompt conflict toggle */}
        <label className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            data-testid="toggle-prompt-conflict"
            checked={state.systemPromptKeywordConflict}
            onChange={(e) =>
              dispatch({ type: "setSystemPromptConflict", active: e.currentTarget.checked })
            }
            className="mt-0.5 accent-[var(--accent-sand)]"
          />
          <span>
            <strong className="block text-[var(--ink-primary)]">
              System prompt keyword conflict
            </strong>
            <span className="font-mono text-[11px] text-[var(--ink-muted)]">
              {state.systemPromptKeywordConflict
                ? config.conflictingSystemPrompt
                : config.cleanSystemPrompt}
            </span>
          </span>
        </label>
      </section>

      {/* Diagnostics */}
      <section
        aria-label="Live Zod and ACI diagnostics"
        data-testid="tool-diagnostics"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            ACI &amp; Schema Diagnostics
          </h3>
          <span className="font-metrics text-xs text-[var(--ink-secondary)]">
            {diagnostics.length === 0 ? "0 issues" : `${diagnostics.length} issue(s)`}
          </span>
        </div>
        {diagnostics.length === 0 ? (
          <p className="flex items-center gap-1.5 text-xs text-[var(--status-emerald)]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            All tool definitions pass Zod, strict schema, and ACI boundary checks.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {diagnostics.map((d) => (
              <li
                key={`${d.code}-${d.line}-${d.toolName ?? ""}-${d.message.slice(0, 24)}`}
                className={`flex items-start gap-2 rounded-[var(--radius-sm)] border px-2.5 py-1.5 text-xs ${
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
                    L{d.line} {d.code}
                  </strong>{" "}
                  — {d.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* tool_choice / strict / extended thinking compatibility matrix */}
      <section
        aria-label="tool_choice and extended thinking compatibility matrix"
        className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
      >
        <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          tool_choice / Strict / Extended Thinking Matrix
        </h3>
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="space-y-1 text-xs text-[var(--ink-muted)]">
            <span>Model</span>
            <select
              data-testid="select-model"
              value={state.modelId}
              onChange={(e) =>
                dispatch({ type: "setModel", modelId: e.currentTarget.value as ClaudeModelId })
              }
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
            >
              {CLAUDE_MODEL_IDS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-[var(--ink-muted)]">
            <span>Thinking</span>
            <select
              data-testid="select-thinking"
              value={state.thinkingMode}
              onChange={(e) =>
                dispatch({
                  type: "setThinkingMode",
                  thinkingMode: e.currentTarget.value as ThinkingMode,
                })
              }
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
            >
              {THINKING_MODES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs text-[var(--ink-muted)]">
            <span>tool_choice</span>
            <select
              data-testid="select-tool-choice"
              value={state.toolChoiceType}
              onChange={(e) =>
                dispatch({
                  type: "setToolChoice",
                  toolChoiceType: e.currentTarget.value as ToolChoiceType,
                })
              }
              className="w-full rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
            >
              {TOOL_CHOICE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-[var(--ink-secondary)]">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="toggle-disable-parallel"
              checked={state.disableParallelToolUse}
              onChange={(e) =>
                dispatch({ type: "setDisableParallel", active: e.currentTarget.checked })
              }
              className="accent-[var(--accent-sand)]"
            />
            disable_parallel_tool_use (inside tool_choice)
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              data-testid="toggle-strict-required"
              checked={state.strictToolsRequired}
              onChange={(e) =>
                dispatch({ type: "setStrictRequired", active: e.currentTarget.checked })
              }
              className="accent-[var(--accent-sand)]"
            />
            Require strict: true schemas
          </label>
        </div>

        <div
          data-testid="tool-choice-status"
          data-status={compat.status}
          aria-live="polite"
          className={`rounded-[var(--radius-sm)] border bg-[var(--bg-canvas)] px-3 py-2 text-xs ${
            compat.status === "ok"
              ? "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]"
              : compat.status === "warning"
                ? "border-[var(--status-amber)]/50 text-[var(--status-amber)]"
                : "border-[var(--status-coral)]/60 text-[var(--status-coral)]"
          }`}
        >
          <strong className="block">{compat.headline}</strong>
          <span className="text-[var(--ink-secondary)]">{compat.message}</span>
        </div>
      </section>

      {/* Dated Runtime Notes */}
      {config.runtimeNotes.length > 0 ? (
        <aside
          data-testid="widget-runtime-note"
          aria-label="Runtime compatibility notes"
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
