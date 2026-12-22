"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useEffect } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { engine } from "./engine";
import type {
  DiffStyle,
  PromptOutputComparatorConfig,
  PromptOutputComparatorState,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const LazyPierreDiff = lazy(() => import("./pierre-diff-client"));

const STATUS_STYLES: Record<string, string> = {
  healthy: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  noisy_false_positives: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  format_drift: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  missed_defects: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
};

const OUTCOME_BADGE: Record<string, { label: string; className: string }> = {
  pass: {
    label: "PASS",
    className: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  },
  false_positive: {
    label: "FALSE POS",
    className: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  },
  format_drift: {
    label: "DRIFT",
    className: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  },
  missed_bug: {
    label: "MISSED",
    className: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  },
  fail: {
    label: "FAIL",
    className: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  },
};

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

class DiffErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Fallback renders accessible plain-text comparison
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

function PlainDiffFallback({
  oldName,
  oldContents,
  newName,
  newContents,
}: {
  oldName: string;
  oldContents: string;
  newName: string;
  newContents: string;
}) {
  return (
    <section
      className="grid gap-3 md:grid-cols-2"
      data-testid="prompt-diff-fallback"
      aria-label="Prompt text comparison"
    >
      <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3">
        <p className="mb-1.5 font-mono text-[11px] text-[var(--ink-muted)]">{oldName}</p>
        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-[1.5] text-[var(--ink-secondary)]">
          {oldContents}
        </pre>
      </div>
      <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3">
        <p className="mb-1.5 font-mono text-[11px] text-[var(--accent-sand-dim)]">{newName}</p>
        <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-[1.5] text-[var(--ink-primary)]">
          {newContents}
        </pre>
      </div>
    </section>
  );
}

export function PromptOutputComparatorView(props: WidgetViewProps) {
  const config = props.config as PromptOutputComparatorConfig;
  const state = useWidgetState<PromptOutputComparatorState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const lastIndex = config.steps.length - 1;
  const consequence = engine.describeConsequence(state, config);
  const candidateContents = engine.buildEffectiveCandidatePrompt(state, config);
  const brokenTargets = new Set(
    engine
      .serializeForTutor(state, config, "lesson")
      .brokenInvariants.map((i) => i.targetId)
      .filter(Boolean),
  );
  const focusNodeId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

  const fallback = (
    <PlainDiffFallback
      oldName={config.baselineLabel}
      oldContents={config.baselinePrompt}
      newName={config.candidateLabel}
      newContents={candidateContents}
    />
  );

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      data-testid="prompt-output-comparator"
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

      <div
        data-testid="comparator-consequence"
        data-status={consequence.status}
        aria-live="polite"
        className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-4 py-3 ${
          STATUS_STYLES[consequence.status] ?? "border-[var(--border-default)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">{consequence.headline}</span>
          <span className="font-metrics text-xs tabular-nums">
            {consequence.passedCount}/{consequence.totalCount} golden cases passing
          </span>
        </div>
        <p className="text-xs leading-[1.5] text-[var(--ink-secondary)]">{consequence.detail}</p>
      </div>

      {/* Stage / Node Strip */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Comparator stages">
        {config.nodes.map((node) => {
          const isStepNode = step?.nodeId === node.id;
          const isFocused = focusNodeId === node.id;
          const isBroken = brokenTargets.has(node.id);
          return (
            <li key={node.id}>
              <button
                type="button"
                data-testid={`node-${node.id}`}
                data-active={isStepNode}
                data-focused={isFocused}
                data-broken={isBroken}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`w-full rounded-[var(--radius-sm)] border px-2.5 py-2 text-left transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                    : isBroken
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

      {/* Manual playback */}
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
          aria-keyshortcuts="["
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Prev
        </button>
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
          <span className="font-metrics shrink-0 tabular-nums">
            {state.stepIndex + 1}/{config.steps.length}
          </span>
        </label>
      </fieldset>

      {step ? (
        <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">{step.title}:</strong> {step.summary}
        </div>
      ) : null}

      {/* Controls */}
      <section
        aria-label="Prompt configuration controls"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Prompt Levers
          </h3>
          <fieldset
            className="m-0 flex items-center gap-1 border-0 p-0"
            aria-label="Diff view mode"
          >
            {(["split", "unified"] as const).map((mode: DiffStyle) => (
              <button
                key={mode}
                type="button"
                data-testid={`diff-mode-${mode}`}
                aria-pressed={state.diffStyle === mode}
                onClick={() => dispatch({ type: "setDiffStyle", diffStyle: mode })}
                className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 capitalize ${
                  state.diffStyle === mode
                    ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                    : ""
                }`}
              >
                {mode}
              </button>
            ))}
          </fieldset>
        </div>
        <div className="grid gap-2">
          {config.toggles.map((toggle) => {
            const checked = Boolean(state.toggles[toggle.field]);
            return (
              <label
                key={toggle.field}
                className="flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2"
              >
                <input
                  type="checkbox"
                  data-testid={`toggle-${toggle.field}`}
                  checked={checked}
                  onChange={(event) =>
                    dispatch({
                      type: "setToggle",
                      field: toggle.field,
                      value: event.currentTarget.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-[var(--ink-primary)]">
                    {toggle.label}
                  </span>
                  <span className="block text-[11px] leading-[1.45] text-[var(--ink-muted)]">
                    {toggle.description}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Lazy Diff Renderer */}
      <section
        aria-label="Prompt diff"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
          <span>
            Comparing{" "}
            <strong className="text-[var(--ink-secondary)]">{config.baselineLabel}</strong> →{" "}
            <strong className="text-[var(--accent-sand)]">{config.candidateLabel}</strong>
          </span>
          <span className="font-metrics uppercase">{state.diffStyle}</span>
        </div>
        <div className="overflow-x-auto rounded-[var(--radius-sm)]">
          <DiffErrorBoundary fallback={fallback}>
            <Suspense fallback={fallback}>
              <LazyPierreDiff
                oldName={config.baselineLabel}
                oldContents={config.baselinePrompt}
                newName={config.candidateLabel}
                newContents={candidateContents}
                diffStyle={state.diffStyle}
              />
            </Suspense>
          </DiffErrorBoundary>
        </div>
      </section>

      {/* Eval Matrix */}
      <section
        aria-label="Golden eval cases"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Golden Eval Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border-default)] text-[11px] text-[var(--ink-muted)]">
                <th className="py-1.5 pr-3 font-medium">Case</th>
                <th className="py-1.5 pr-3 font-medium">Outcome</th>
                <th className="py-1.5 font-medium">Observation</th>
              </tr>
            </thead>
            <tbody>
              {consequence.cases.map((evalCase) => {
                const badge = OUTCOME_BADGE[evalCase.outcome] ?? {
                  label: evalCase.outcome.toUpperCase(),
                  className: "border-[var(--border-default)] text-[var(--ink-secondary)]",
                };
                const isFocusedCase = step?.focusCaseId === evalCase.id;
                return (
                  <tr
                    key={evalCase.id}
                    data-testid={`eval-case-${evalCase.id}`}
                    data-passed={evalCase.passed}
                    className={`border-b border-[var(--border-default)]/60 last:border-b-0 ${
                      isFocusedCase ? "bg-[var(--bg-elevated)]/70" : ""
                    }`}
                  >
                    <td className="py-2 pr-3 align-top font-medium text-[var(--ink-primary)]">
                      {evalCase.label}
                    </td>
                    <td className="py-2 pr-3 align-top">
                      <span
                        className={`font-metrics inline-block rounded-[var(--radius-sm)] border px-1.5 py-0.5 text-[10px] ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-2 align-top text-[var(--ink-secondary)]">{evalCase.note}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Source / Example Files for WidgetRef line focus */}
      {config.files.map((file) => (
        <section
          key={file.fileId}
          aria-label={file.filename}
          className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3"
        >
          <p className="mb-2 font-mono text-[11px] text-[var(--ink-muted)]">{file.filename}</p>
          <ol className="space-y-0.5 font-mono text-xs">
            {file.lines.map((line, i) => {
              const lineNo = i + 1;
              const isHighlighted =
                focusedLines !== null &&
                focusedLines.fileId === file.fileId &&
                lineNo >= focusedLines.start &&
                lineNo <= focusedLines.end;
              return (
                <li
                  key={`${file.fileId}:${lineNo}`}
                  data-highlighted={isHighlighted}
                  className={`flex gap-3 rounded-[2px] px-1.5 ${
                    isHighlighted
                      ? "bg-[var(--accent-sand)]/15 text-[var(--ink-primary)]"
                      : "text-[var(--ink-secondary)]"
                  }`}
                >
                  <span className="w-5 shrink-0 select-none text-right text-[var(--ink-muted)] tabular-nums">
                    {lineNo}
                  </span>
                  <span className="whitespace-pre-wrap break-words">{line || " "}</span>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <BreakFixPanel goalSpec={props.goalSpec} skipToTestHref={props.skipToTestHref} />
    </section>
  );
}
