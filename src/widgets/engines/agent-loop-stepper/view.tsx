"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { engine, getNodeLabel, getTraceSteps } from "./engine";
import {
  type AgentLoopState,
  type AgentLoopStepperConfig,
  type LoopSettings,
  TRACE_IDS,
  TRACE_LABELS,
  type TraceId,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const STATUS_STYLES: Record<string, string> = {
  running: "border-[var(--status-cobalt)]/50 text-[var(--status-cobalt)]",
  completed: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  premature_exit: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  api_error: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  executed_truncated_tool: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
};

const STATUS_LABELS: Record<string, string> = {
  running: "Running",
  completed: "Healthy",
  premature_exit: "Premature exit",
  api_error: "API error",
  executed_truncated_tool: "Unsafe execution",
};

function parseFocusedLines(id: string | undefined): { fileId: string; start: number; end: number } | null {
  if (!id) {
    return null;
  }
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) {
    return null;
  }
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

function useReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
}

export function AgentLoopStepperView(props: WidgetViewProps) {
  const config = props.config as AgentLoopStepperConfig;
  const state = useWidgetState<AgentLoopState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  // Manual playback only: one step per tick, stops on the final step, never loops.
  useEffect(() => {
    if (!state.playing) {
      return;
    }
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const steps = getTraceSteps(config, state.trace);
  const step = steps[state.stepIndex] ?? steps[0];
  const consequence = engine.describeConsequence(state, config);
  const lastIndex = config.steps.length - 1;

  const nodeOrder = config.nodes.map((n) => n.id);
  const activeNodeId = step?.nodeId;
  const traceNodeIds = new Set(steps.map((s) => s.nodeId));
  const brokenTargets = new Set(
    engine
      .serializeForTutor(state, config, "lesson")
      .brokenInvariants.map((i) => i.targetId)
      .filter(Boolean),
  );
  const focusId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

  const playback = (
    <div
      role="group"
      aria-label="Playback"
      className="flex flex-wrap items-center gap-2"
      data-testid="playback-controls"
    >
      <button
        type="button"
        className={BUTTON_QUIET}
        data-testid="step-prev"
        onClick={() => dispatch({ type: "prev" })}
        disabled={state.stepIndex === 0}
        aria-keyshortcuts="["
      >
        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Prev
      </button>
      {!props.simplerViewSummary || !state.simplerViewActive ? (
        <button
          type="button"
          className={BUTTON_PRIMARY}
          data-testid="play-pause"
          aria-pressed={state.playing}
          aria-keyshortcuts="Space"
          onClick={() => dispatch({ type: state.playing ? "pause" : "play" })}
        >
          {state.playing ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {state.playing ? "Pause" : "Play"}
        </button>
      ) : null}
      <button
        type="button"
        className={BUTTON_QUIET}
        data-testid="step-next"
        onClick={() => dispatch({ type: "next" })}
        disabled={state.stepIndex === lastIndex}
        aria-keyshortcuts="]"
      >
        Next
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      <label className="flex min-w-[140px] flex-1 items-center gap-2 text-xs text-[var(--ink-muted)]">
        <span className="sr-only">Scrub through steps</span>
        <input
          type="range"
          data-testid="step-scrubber"
          min={0}
          max={lastIndex}
          step={1}
          value={state.stepIndex}
          aria-valuetext={`Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.title ?? ""}`}
          onChange={(event) =>
            dispatch({ type: "setStep", stepIndex: Number(event.currentTarget.value) })
          }
          className="h-8 w-full accent-[var(--accent-sand)]"
        />
        <span className="font-metrics w-[64px] shrink-0 text-right" data-testid="step-counter">
          {state.stepIndex + 1} / {config.steps.length}
        </span>
      </label>
    </div>
  );

  if (state.simplerViewActive) {
    return (
      <div className="space-y-4" data-testid="widget-simplified" data-widget-id={config.widgetId}>
        <div className="rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)]/50 bg-[var(--bg-elevated)] p-4">
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
            Simpler View
          </p>
          <p className="mt-1 text-sm leading-[1.6] text-[var(--ink-secondary)]">
            {props.simplerViewSummary}
          </p>
        </div>
        <ol className="space-y-2" aria-label="Loop steps in plain order">
          {steps.map((s) => {
            const isCurrent = s.stepIndex === state.stepIndex;
            return (
              <li
                key={s.stepIndex}
                data-testid={`simple-step-${s.stepIndex}`}
                aria-current={isCurrent ? "step" : undefined}
                className={`rounded-[var(--radius-md)] border p-3 text-sm ${
                  isCurrent
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-muted)]"
                }`}
              >
                <span className="font-metrics mr-2 text-xs text-[var(--accent-sand-dim)]">
                  {s.stepIndex + 1}
                </span>
                {s.title}
                {isCurrent ? (
                  <p className="mt-1 text-[13px] leading-[1.55] text-[var(--ink-secondary)]">
                    {s.summary}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
        {playback}
        <ConsequenceReadout consequence={consequence} />
        <button
          type="button"
          className={BUTTON_QUIET}
          data-testid="back-to-full-view"
          onClick={exitSimplerView}
        >
          Back to full view
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="widget-full" data-widget-id={config.widgetId}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PresetBar presets={props.presets} />
        <fieldset className="m-0 flex border-0 p-0" aria-label="Trace">
          <legend className="sr-only">Choose a loop trace to step through</legend>
          <div className="flex rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-surface)] p-0.5">
            {TRACE_IDS.map((trace) => (
              <button
                key={trace}
                type="button"
                data-testid={`trace-${trace}`}
                aria-pressed={state.trace === trace}
                onClick={() => dispatch({ type: "setTrace", trace })}
                className={`min-h-[32px] rounded-[var(--radius-sm)] px-2.5 text-xs transition-colors ${
                  state.trace === trace
                    ? "bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {TRACE_LABELS[trace as TraceId]}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <ol
        aria-label={`${config.scenarioLabel} loop nodes`}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4"
        data-testid="loop-nodes"
      >
        {nodeOrder.map((nodeId) => {
          const isActive = nodeId === activeNodeId;
          const isFocused = nodeId === focusId;
          const isBroken = brokenTargets.has(nodeId);
          const inTrace = traceNodeIds.has(nodeId);
          return (
            <li key={nodeId}>
              <button
                type="button"
                id={`widget-node-${nodeId}`}
                data-testid={`node-${nodeId}`}
                data-active={isActive}
                data-highlighted={isFocused}
                data-broken={isBroken}
                aria-current={isActive ? "step" : undefined}
                aria-pressed={isFocused}
                disabled={false}
                onClick={() => dispatch({ type: "highlight", nodeId })}
                className={`flex min-h-[56px] w-full flex-col items-start justify-between gap-1 rounded-[var(--radius-md)] border p-2.5 text-left text-xs transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] ring-2 ring-[var(--accent-sand)]"
                    : isActive
                      ? "border-[var(--status-cobalt)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                } ${inTrace ? "" : "opacity-60"}`}
              >
                <span className="text-[var(--ink-primary)]">{getNodeLabel(config, nodeId)}</span>
                <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                  {isActive ? "current step" : inTrace ? "in this trace" : "other trace"}
                  {isBroken ? " · broken" : ""}
                  {isFocused ? " · highlighted" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <section
        aria-label="Current step"
        data-testid="current-step"
        className="space-y-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-metrics text-xs text-[var(--accent-sand-dim)]">
            Step {state.stepIndex + 1}
          </span>
          <span
            data-testid="stop-reason-badge"
            className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
          >
            stop_reason: {step?.stopReason ?? "—"}
          </span>
        </div>
        <h3 className="text-sm font-medium text-[var(--ink-primary)]">{step?.title}</h3>
        <p className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">{step?.summary}</p>
      </section>

      {playback}
      <ConsequenceReadout consequence={consequence} />

      <div className="grid gap-4 xl:grid-cols-2">
        <CodePanel config={config} focusedLines={focusedLines} />
        <SettingsPanel settings={state.settings} />
      </div>

      <BreakFixPanel goalSpec={props.goalSpec} skipToTestHref={props.skipToTestHref} />
    </div>
  );
}

function ConsequenceReadout({
  consequence,
}: {
  consequence: ReturnType<typeof engine.describeConsequence>;
}) {
  return (
    <section
      aria-label="Live consequence"
      data-testid="consequence-readout"
      data-status={consequence.status}
      // Polite live region: screen readers hear each deterministic consequence change.
      aria-live="polite"
      className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-terminal)] p-3 ${
        STATUS_STYLES[consequence.status] ?? ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-metrics text-[11px] uppercase tracking-[0.06em]">
          {STATUS_LABELS[consequence.status] ?? consequence.status}
        </span>
        <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
          tools executed {consequence.toolsExecuted}/{consequence.toolsRequested}
        </span>
      </div>
      <p className="text-sm font-medium">{consequence.headline}</p>
      <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">{consequence.detail}</p>
    </section>
  );
}

function CodePanel({
  config,
  focusedLines,
}: {
  config: AgentLoopStepperConfig;
  focusedLines: { fileId: string; start: number; end: number } | null;
}) {
  const file = config.files[0];
  const firstFocusedRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const focusKey = focusedLines ? `${focusedLines.fileId}:${focusedLines.start}` : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll only when the focused range changes
  useEffect(() => {
    if (focusKey) {
      firstFocusedRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }, [focusKey]);

  if (!file) {
    return null;
  }
  return (
    <section
      aria-label={`${file.filename} source`}
      data-testid="code-panel"
      className="min-w-0 overflow-hidden rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)]"
    >
      <div className="font-metrics border-b border-[var(--border-subtle)] px-3 py-1.5 text-[11px] text-[var(--ink-muted)]">
        {file.filename}
      </div>
      <div className="overflow-x-auto py-2 font-metrics text-[12px] leading-[1.7]">
        {file.lines.map((line, index) => {
          const lineNumber = index + 1;
          const focused =
            focusedLines !== null &&
            focusedLines.fileId === file.fileId &&
            lineNumber >= focusedLines.start &&
            lineNumber <= focusedLines.end;
          const isFirst = focused && lineNumber === focusedLines?.start;
          return (
            <div
              key={`${file.fileId}-${lineNumber}`}
              ref={isFirst ? firstFocusedRef : undefined}
              data-testid={`code-line-${lineNumber}`}
              data-focused={focused}
              className={`flex whitespace-pre px-3 ${
                focused ? "bg-[var(--accent-sand)]/15 text-[var(--ink-primary)]" : "text-[var(--ink-secondary)]"
              }`}
            >
              <span className="mr-3 w-5 shrink-0 select-none text-right text-[var(--ink-muted)]">
                {lineNumber}
              </span>
              <code>{line}</code>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SettingsPanel({ settings }: { settings: LoopSettings }) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const selectClass =
    "min-h-[36px] w-full rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-terminal)] px-2 text-xs text-[var(--ink-primary)]";
  return (
    <section
      aria-label="Loop settings"
      data-testid="settings-panel"
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Loop contract
      </p>
      <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
        <span>When does the loop stop?</span>
        <select
          data-testid="setting-terminationMode"
          className={selectClass}
          value={settings.terminationMode}
          onChange={(e) =>
            dispatch({ type: "setSetting", field: "terminationMode", value: e.currentTarget.value })
          }
        >
          <option value="stop_reason">Branch on response.stop_reason</option>
          <option value="text_presence">Exit when the reply contains text</option>
        </select>
      </label>
      <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
        <span>How are parallel tool_results returned?</span>
        <select
          data-testid="setting-toolResultBundling"
          className={selectClass}
          value={settings.toolResultBundling}
          onChange={(e) =>
            dispatch({
              type: "setSetting",
              field: "toolResultBundling",
              value: e.currentTarget.value,
            })
          }
        >
          <option value="single_user_turn_first">All in one user turn, results first</option>
          <option value="split_with_prefix_text">Split across turns / text first</option>
        </select>
      </label>
      <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
        <span>What happens on stop_reason === 'pause_turn'?</span>
        <select
          data-testid="setting-pauseTurnHandling"
          className={selectClass}
          value={settings.pauseTurnHandling}
          onChange={(e) =>
            dispatch({
              type: "setSetting",
              field: "pauseTurnHandling",
              value: e.currentTarget.value,
            })
          }
        >
          <option value="resume_unchanged">Resume: re-send assistant content unchanged</option>
          <option value="treat_as_end_turn">Treat it as the final answer</option>
        </select>
      </label>
      <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
        <input
          type="checkbox"
          data-testid="setting-guardMaxTokensToolUse"
          className="h-4 w-4 accent-[var(--accent-sand)]"
          checked={settings.guardMaxTokensToolUse}
          onChange={(e) =>
            dispatch({
              type: "setSetting",
              field: "guardMaxTokensToolUse",
              value: e.currentTarget.checked,
            })
          }
        />
        <span>Discard truncated tool_use on max_tokens</span>
      </label>
      <p className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
        Changes update the consequence readout instantly.
      </p>
    </section>
  );
}
