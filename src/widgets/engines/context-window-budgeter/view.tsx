"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { computeContextMetrics, getContextNodeLabel } from "./engine";
import {
  CONTEXT_BUDGETER_NODE_IDS,
  type ContextArtifactFile,
  type ContextBudgetControls,
  type ContextBudgeterNodeId,
  type ContextWindowBudgeterConfig,
  type ContextWindowBudgeterState,
  type TokenSegment,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1500;

const STATUS_STYLES: Readonly<Record<string, string>> = {
  healthy: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  degraded: "border-[var(--status-amber)]/50 text-[var(--status-amber)]",
  critical: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
};

const SEGMENT_COLORS: Readonly<Record<TokenSegment["key"], string>> = {
  system: "var(--status-cobalt)",
  tool_defs: "var(--accent-sand)",
  case_facts: "var(--status-emerald)",
  history: "var(--status-teal)",
  retrieved: "var(--status-amber)",
  tool_outputs: "var(--status-coral)",
  artifacts: "var(--ink-secondary)",
};

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

function useReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

export function ContextWindowBudgeterView(props: WidgetViewProps) {
  const config = props.config as ContextWindowBudgeterConfig;
  const state = useWidgetState<ContextWindowBudgeterState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const metrics = computeContextMetrics(state, config);
  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const lastIndex = config.steps.length - 1;
  const focusId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;
  const brokenTargets = new Set(metrics.brokenInvariants.map((b) => b.targetId).filter(Boolean));
  const activeNodes: readonly ContextBudgeterNodeId[] =
    config.variant === "conversation"
      ? [
          "node_system_prompt",
          "node_tool_definitions",
          "node_case_facts",
          "node_sliding_window",
          "node_tool_outputs",
          "node_lost_in_middle",
          ...(config.runtimeNotes.length > 0 ? (["node_runtime_notes"] as const) : []),
        ]
      : [
          "node_system_prompt",
          "node_tool_definitions",
          "node_sliding_window",
          "node_tool_outputs",
          "node_lost_in_middle",
          "node_exploration_artifacts",
          ...(config.runtimeNotes.length > 0 ? (["node_runtime_notes"] as const) : []),
        ];
  const nodeList = activeNodes.filter((n) => CONTEXT_BUDGETER_NODE_IDS.includes(n));

  const playback = (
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
        <span className="sr-only">Scrub through turns</span>
        <input
          type="range"
          data-testid="step-scrubber"
          min={0}
          max={lastIndex}
          step={1}
          value={state.stepIndex}
          aria-valuetext={`Step ${state.stepIndex + 1} of ${config.steps.length}: ${step?.label ?? ""}`}
          onChange={(e) => dispatch({ type: "setStep", stepIndex: Number(e.currentTarget.value) })}
          className="h-8 w-full accent-[var(--accent-sand)]"
        />
        <span className="font-metrics w-[64px] shrink-0 text-right" data-testid="step-counter">
          {state.stepIndex + 1} / {config.steps.length}
        </span>
      </label>
    </fieldset>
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
        <TokenStackSvgBar
          segments={metrics.segments}
          totalTokens={metrics.totalTokens}
          budgetTokens={metrics.budgetTokens}
          utilizationPct={metrics.utilizationPct}
          overBudget={metrics.overBudget}
        />
        {playback}
        <ConsequenceBanner metrics={metrics} />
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
      <PresetBar presets={props.presets} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="context-nodes">
        {nodeList.map((nodeId) => {
          const isFocused = nodeId === focusId;
          const isBroken = brokenTargets.has(nodeId);
          return (
            <button
              key={nodeId}
              type="button"
              id={`widget-node-${nodeId}`}
              data-testid={`node-${nodeId}`}
              data-highlighted={isFocused}
              data-broken={isBroken}
              aria-pressed={isFocused}
              onClick={() => dispatch({ type: "highlight", nodeId })}
              className={`flex min-h-[48px] flex-col items-start justify-between rounded-[var(--radius-md)] border px-2.5 py-2 text-left text-xs transition-colors ${
                isFocused
                  ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] ring-2 ring-[var(--accent-sand)]"
                  : isBroken
                    ? "border-[var(--status-coral)]/50 bg-[var(--bg-surface)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)]"
              }`}
            >
              <span className="text-[var(--ink-primary)]">{getContextNodeLabel(nodeId)}</span>
              <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                {isBroken ? "needs fix" : isFocused ? "highlighted" : "inspect"}
              </span>
            </button>
          );
        })}
      </div>

      <section
        aria-label="Current turn"
        data-testid="current-step"
        className="space-y-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-metrics text-xs text-[var(--accent-sand-dim)]">
            Turn {step?.turnNumber ?? 1}
          </span>
          <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
            {step?.summarizationPasses ?? 0} summarization passes
          </span>
        </div>
        <h3 className="text-sm font-medium text-[var(--ink-primary)]">{step?.label}</h3>
        <p className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">
          {step?.description}
        </p>
      </section>

      {playback}

      <TokenStackSvgBar
        segments={metrics.segments}
        totalTokens={metrics.totalTokens}
        budgetTokens={metrics.budgetTokens}
        utilizationPct={metrics.utilizationPct}
        overBudget={metrics.overBudget}
      />

      <ConsequenceBanner metrics={metrics} />

      <div className="grid gap-4 xl:grid-cols-2">
        <AttentionHeatmap zones={metrics.attentionZones} />
        <FactIntegrityPanel facts={metrics.factItems} integrityPct={metrics.factIntegrityPct} />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ControlsPanel variant={config.variant} controls={state.controls} />
        {config.files[0] ? <CodePanel file={config.files[0]} focusedLines={focusedLines} /> : null}
      </div>

      {config.runtimeNotes.length > 0 ? (
        <section
          aria-label="Widget Runtime Notes"
          data-testid="widget-runtime-notes"
          id="widget-node-node_runtime_notes"
          className={`space-y-2 rounded-[var(--radius-md)] border bg-[var(--bg-terminal)] p-3 ${
            focusId === "node_runtime_notes"
              ? "border-[var(--accent-sand)] ring-2 ring-[var(--accent-sand)]"
              : "border-[var(--status-teal)]/40"
          }`}
        >
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--status-teal)]">
            Runtime Notes · ungraded live API context
          </p>
          {config.runtimeNotes.map((rn) => (
            <div
              key={rn.id}
              className="space-y-1 text-xs leading-[1.5] text-[var(--ink-secondary)]"
            >
              <p className="font-medium text-[var(--ink-primary)]">
                {rn.id}: {rn.title} ({rn.verifiedAt})
              </p>
              <p>{rn.runtimeBehavior}</p>
            </div>
          ))}
        </section>
      ) : null}

      <BreakFixPanel goalSpec={props.goalSpec} skipToTestHref={props.skipToTestHref} />
    </div>
  );
}

function TokenStackSvgBar({
  segments,
  totalTokens,
  budgetTokens,
  utilizationPct,
  overBudget,
}: {
  segments: readonly TokenSegment[];
  totalTokens: number;
  budgetTokens: number;
  utilizationPct: number;
  overBudget: boolean;
}) {
  const denom = Math.max(budgetTokens, totalTokens, 1);
  let cursorX = 0;
  const budgetX = (budgetTokens / denom) * 100;

  return (
    <section
      aria-label="Context token allocation"
      data-testid="token-stack-bar"
      className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Token Stack Allocation
        </p>
        <p
          className={`font-metrics text-xs ${
            overBudget ? "text-[var(--status-coral)]" : "text-[var(--accent-sand)]"
          }`}
        >
          {totalTokens.toLocaleString()} / {budgetTokens.toLocaleString()} tok ({utilizationPct}%)
        </p>
      </div>
      <svg
        role="img"
        aria-label={`Stacked bar showing ${utilizationPct}% of ${budgetTokens.toLocaleString()} token budget used`}
        viewBox="0 0 100 10"
        preserveAspectRatio="none"
        className="h-5 w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)]"
      >
        {segments.map((seg) => {
          const width = (seg.tokens / denom) * 100;
          const x = cursorX;
          cursorX += width;
          return (
            <rect
              key={seg.key}
              x={x}
              y={0}
              width={Math.max(0.4, width)}
              height={10}
              fill={SEGMENT_COLORS[seg.key]}
            />
          );
        })}
        <line
          x1={budgetX}
          y1={0}
          x2={budgetX}
          y2={10}
          stroke="var(--ink-primary)"
          strokeWidth={0.5}
          strokeDasharray="1.5 1"
        />
      </svg>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {segments.map((seg) => (
          <span
            key={seg.key}
            className="font-metrics inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-secondary)]"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: SEGMENT_COLORS[seg.key] }}
              aria-hidden="true"
            />
            {seg.label}: {seg.tokens.toLocaleString()}
          </span>
        ))}
      </div>
    </section>
  );
}

function AttentionHeatmap({
  zones,
}: {
  zones: ReturnType<typeof computeContextMetrics>["attentionZones"];
}) {
  return (
    <section
      aria-label="Lost-in-the-middle recall profile"
      data-testid="attention-heatmap"
      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Position Recall Profile
      </p>
      <div className="grid grid-cols-3 gap-2">
        {zones.map((z) => {
          const tone =
            z.recallPct >= 85
              ? "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]"
              : z.recallPct >= 65
                ? "border-[var(--status-amber)]/50 text-[var(--status-amber)]"
                : "border-[var(--status-coral)]/60 text-[var(--status-coral)]";
          return (
            <div
              key={z.position}
              className={`rounded-[var(--radius-sm)] border bg-[var(--bg-terminal)] p-2 ${tone}`}
            >
              <p className="font-metrics text-[10px] uppercase text-[var(--ink-muted)]">
                {z.label}
              </p>
              <p className="font-metrics text-base font-semibold">{z.recallPct}%</p>
              <p className="mt-1 text-[11px] leading-[1.35] text-[var(--ink-secondary)]">
                {z.contentSummary}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FactIntegrityPanel({
  facts,
  integrityPct,
}: {
  facts: ReturnType<typeof computeContextMetrics>["factItems"];
  integrityPct: number;
}) {
  return (
    <section
      aria-label="Fact integrity"
      data-testid="fact-integrity-panel"
      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Exact Fact Integrity
        </p>
        <span
          className={`font-metrics text-xs ${
            integrityPct === 100 ? "text-[var(--status-emerald)]" : "text-[var(--status-coral)]"
          }`}
        >
          {integrityPct}% exact
        </span>
      </div>
      <ul className="space-y-1.5">
        {facts.map((fact) => (
          <li
            key={fact.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-2.5 py-1.5 text-xs"
          >
            <span className="text-[var(--ink-muted)]">{fact.label}</span>
            <span
              className={`font-metrics ${
                fact.intact ? "text-[var(--status-emerald)]" : "text-[var(--status-coral)]"
              }`}
            >
              {fact.renderedValue}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ConsequenceBanner({ metrics }: { metrics: ReturnType<typeof computeContextMetrics> }) {
  return (
    <section
      aria-label="Live consequence"
      data-testid="consequence-readout"
      data-status={metrics.status}
      aria-live="polite"
      className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-terminal)] p-3 ${
        STATUS_STYLES[metrics.status] ?? ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-metrics text-[11px] uppercase tracking-[0.06em]">
          {metrics.status}
        </span>
        <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
          tool defs {metrics.toolDefsSharePct}% · drift {metrics.typicalPatternsDriftRisk}
        </span>
      </div>
      <p className="text-sm font-medium">{metrics.headline}</p>
      <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">{metrics.detail}</p>
    </section>
  );
}

function ControlsPanel({
  variant,
  controls,
}: {
  variant: ContextWindowBudgeterConfig["variant"];
  controls: ContextBudgetControls;
}) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const toggle = (field: keyof ContextBudgetControls, label: string, checked: boolean) => (
    <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
      <input
        type="checkbox"
        data-testid={`control-${field}`}
        className="h-4 w-4 accent-[var(--accent-sand)]"
        checked={checked}
        onChange={(e) => dispatch({ type: "setControl", field, value: e.currentTarget.checked })}
      />
      <span>{label}</span>
    </label>
  );

  return (
    <section
      aria-label="Context controls"
      data-testid="controls-panel"
      className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Context Controls
      </p>
      {variant === "conversation" ? (
        <>
          <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
            <span className="flex justify-between">
              <span>Registered tool definitions</span>
              <span className="font-metrics text-[var(--accent-sand)]">
                {controls.registeredToolCount}
              </span>
            </span>
            <input
              type="range"
              data-testid="control-registeredToolCount"
              min={1}
              max={80}
              value={controls.registeredToolCount}
              onChange={(e) =>
                dispatch({
                  type: "setControl",
                  field: "registeredToolCount",
                  value: Number(e.currentTarget.value),
                })
              }
              className="h-7 w-full accent-[var(--accent-sand)]"
            />
          </label>
          {toggle("pinCaseFacts", "Pin exact case facts outside summaries", controls.pinCaseFacts)}
          {toggle("trimToolOutputs", "Trim verbose tool outputs", controls.trimToolOutputs)}
          {toggle(
            "slidingWindowEnabled",
            "Apply sliding window to history & retrievals",
            controls.slidingWindowEnabled,
          )}
          {controls.slidingWindowEnabled ? (
            <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
              <span className="flex justify-between">
                <span>Sliding window turns</span>
                <span className="font-metrics text-[var(--accent-sand)]">
                  {controls.slidingWindowTurns}
                </span>
              </span>
              <input
                type="range"
                data-testid="control-slidingWindowTurns"
                min={2}
                max={20}
                value={controls.slidingWindowTurns}
                onChange={(e) =>
                  dispatch({
                    type: "setControl",
                    field: "slidingWindowTurns",
                    value: Number(e.currentTarget.value),
                  })
                }
                className="h-7 w-full accent-[var(--accent-sand)]"
              />
            </label>
          ) : null}
          {toggle(
            "summaryFirstHeaders",
            "Place key findings summary first with headers",
            controls.summaryFirstHeaders,
          )}
        </>
      ) : (
        <>
          {toggle(
            "subagentIsolation",
            "Isolate verbose exploration in subagents",
            controls.subagentIsolation,
          )}
          {toggle(
            "scratchpadEnabled",
            "Maintain persistent scratchpad file",
            controls.scratchpadEnabled,
          )}
          {toggle(
            "phaseSummaryEnabled",
            "Emit concise phase summaries across boundaries",
            controls.phaseSummaryEnabled,
          )}
          {toggle(
            "crashRecoveryManifest",
            "Export crash-recovery manifest",
            controls.crashRecoveryManifest,
          )}
          {toggle("compactApplied", "Run /compact in long session", controls.compactApplied)}
        </>
      )}
    </section>
  );
}

function CodePanel({
  file,
  focusedLines,
}: {
  file: ContextArtifactFile;
  focusedLines: { fileId: string; start: number; end: number } | null;
}) {
  const firstRef = useRef<HTMLDivElement | null>(null);
  const reduced = useReducedMotion();
  const focusKey = focusedLines ? `${focusedLines.fileId}:${focusedLines.start}` : "";

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll only when focused range changes
  useEffect(() => {
    if (focusKey) {
      firstRef.current?.scrollIntoView?.({
        block: "nearest",
        behavior: reduced ? "auto" : "smooth",
      });
    }
  }, [focusKey]);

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
          return (
            <div
              key={`${file.fileId}-${lineNumber}`}
              ref={focused && lineNumber === focusedLines?.start ? firstRef : undefined}
              data-testid={`code-line-${lineNumber}`}
              data-focused={focused}
              className={`flex whitespace-pre px-3 ${
                focused
                  ? "bg-[var(--accent-sand)]/15 text-[var(--ink-primary)]"
                  : "text-[var(--ink-secondary)]"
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
