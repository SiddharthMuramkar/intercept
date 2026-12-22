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
import {
  computeReliabilityMetrics,
  getReliabilityNodeLabel,
  getVariantItemCount,
  getVariantStepLabel,
} from "./engine";
import type {
  ReliabilityControls,
  ReliabilityNodeId,
  ReliabilityRouterConfig,
  ReliabilityRouterState,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1500;

const STATUS_STYLES: Readonly<Record<string, string>> = {
  healthy: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  degraded: "border-[var(--status-amber)]/50 text-[var(--status-amber)]",
  critical: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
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

function getNodesForVariant(config: ReliabilityRouterConfig): readonly ReliabilityNodeId[] {
  const base: ReliabilityNodeId[] =
    config.variant === "escalation"
      ? ["node_routing_gate", "node_human_handoff", "node_disambiguation"]
      : config.variant === "error_propagation"
        ? ["node_error_envelope", "node_coverage_report"]
        : config.variant === "calibration"
          ? ["node_calibration_matrix", "node_human_handoff", "node_audit_sampler"]
          : ["node_provenance_ledger", "node_coverage_report"];
  return config.runtimeNotes.length > 0 ? [...base, "node_runtime_notes"] : base;
}

export function ReliabilityEscalationRouterView(props: WidgetViewProps) {
  const config = props.config as ReliabilityRouterConfig;
  const state = useWidgetState<ReliabilityRouterState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const metrics = computeReliabilityMetrics(state, config);
  const totalItems = getVariantItemCount(config);
  const lastIndex = Math.max(0, totalItems - 1);
  const currentLabel = getVariantStepLabel(config, state.stepIndex);
  const focusId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;
  const brokenTargets = new Set(metrics.brokenInvariants.map((b) => b.targetId).filter(Boolean));
  const nodeList = getNodesForVariant(config);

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
        <span className="sr-only">Scrub through cases</span>
        <input
          type="range"
          data-testid="step-scrubber"
          min={0}
          max={lastIndex}
          step={1}
          value={state.stepIndex}
          aria-valuetext={`Item ${state.stepIndex + 1} of ${totalItems}: ${currentLabel}`}
          onChange={(e) => dispatch({ type: "setStep", stepIndex: Number(e.currentTarget.value) })}
          className="h-8 w-full accent-[var(--accent-sand)]"
        />
        <span className="font-metrics w-[64px] shrink-0 text-right" data-testid="step-counter">
          {state.stepIndex + 1} / {totalItems}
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

  const activeOutcome = metrics.caseOutcomes[state.stepIndex] ?? metrics.caseOutcomes[0];

  return (
    <div className="space-y-5" data-testid="widget-full" data-widget-id={config.widgetId}>
      <PresetBar presets={props.presets} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="router-nodes">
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
              <span className="text-[var(--ink-primary)]">{getReliabilityNodeLabel(nodeId)}</span>
              <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                {isBroken ? "needs fix" : isFocused ? "highlighted" : "inspect"}
              </span>
            </button>
          );
        })}
      </div>

      {playback}

      <section
        aria-label="Decision routing matrix"
        data-testid="routing-matrix"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            {config.variant.replace(/_/g, " ")} matrix
          </p>
          <span className="font-metrics text-xs text-[var(--accent-sand)]">
            {metrics.correctDecisions}/{metrics.itemCount} verified
          </span>
        </div>
        <ul className="space-y-2">
          {metrics.caseOutcomes.map((outcome) => {
            const isCurrent = outcome.index === state.stepIndex;
            return (
              <li key={outcome.index}>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "setStep", stepIndex: outcome.index })}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`w-full rounded-[var(--radius-sm)] border p-2.5 text-left text-xs transition-colors ${
                    isCurrent
                      ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-terminal)]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-[var(--ink-primary)]">{outcome.label}</span>
                    <span
                      className={`font-metrics text-[11px] ${
                        outcome.correct
                          ? "text-[var(--status-emerald)]"
                          : "text-[var(--status-coral)]"
                      }`}
                    >
                      {outcome.decision}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-[1.45] text-[var(--ink-secondary)]">
                    {outcome.rationale}
                  </p>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {config.variant === "calibration" ? (
        <section
          aria-label="Segment accuracy vs aggregate"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
        >
          <div className="flex justify-between font-metrics text-[11px]">
            <span className="text-[var(--ink-muted)]">Aggregate vs worst segment</span>
            <span className="text-[var(--accent-sand)]">
              {metrics.aggregateAccuracyPct}% overall · {metrics.worstSegmentAccuracyPct}% worst
            </span>
          </div>
          {config.segments.map((seg) => (
            <div key={seg.id} className="space-y-1">
              <div className="flex justify-between text-[11px] text-[var(--ink-secondary)]">
                <span>
                  {seg.label} ({seg.volumePct}% vol)
                </span>
                <span className="font-metrics">{seg.actualAccuracyPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-terminal)]">
                <div
                  className="h-full"
                  style={{
                    width: `${seg.actualAccuracyPct}%`,
                    backgroundColor:
                      seg.actualAccuracyPct >= 90 ? "var(--status-emerald)" : "var(--status-coral)",
                  }}
                />
              </div>
            </div>
          ))}
        </section>
      ) : null}

      {config.variant === "provenance" && config.claims[state.stepIndex] ? (
        <section
          aria-label="Selected claim citations"
          className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
        >
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Sources for {config.claims[state.stepIndex]?.claimLabel}
          </p>
          {config.claims[state.stepIndex]?.sources.map((src) => (
            <div
              key={`${src.sourceName}-${src.publishedAt}`}
              className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-2 text-xs"
            >
              <div className="flex flex-wrap justify-between gap-2 font-metrics text-[11px]">
                <span className="text-[var(--accent-sand)]">{src.sourceName}</span>
                <span className="text-[var(--ink-muted)]">{src.publishedAt}</span>
              </div>
              <p className="mt-1 text-[var(--ink-primary)]">{src.valueText}</p>
              <p className="text-[11px] text-[var(--ink-secondary)]">{src.excerpt}</p>
            </div>
          ))}
        </section>
      ) : null}

      {activeOutcome ? <ConsequenceBanner metrics={metrics} /> : null}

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

function ConsequenceBanner({ metrics }: { metrics: ReturnType<typeof computeReliabilityMetrics> }) {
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
          fail-closed {metrics.failClosed ? "on" : "off"} · {metrics.routingAccuracyPct}%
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
  variant: ReliabilityRouterConfig["variant"];
  controls: ReliabilityControls;
}) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const selectClass =
    "min-h-[36px] w-full rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-terminal)] px-2 text-xs text-[var(--ink-primary)]";
  const toggle = (field: keyof ReliabilityControls, label: string, checked: boolean) => (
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
      aria-label="Reliability controls"
      data-testid="controls-panel"
      className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Policy Controls
      </p>
      {variant === "escalation" ? (
        <>
          <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Escalation routing mode</span>
            <select
              data-testid="control-routingMode"
              className={selectClass}
              value={controls.routingMode}
              onChange={(e) =>
                dispatch({ type: "setControl", field: "routingMode", value: e.currentTarget.value })
              }
            >
              <option value="explicit_criteria">Explicit policy criteria</option>
              <option value="sentiment_proxy">Sentiment score proxy</option>
              <option value="raw_confidence_proxy">Raw self-reported confidence</option>
            </select>
          </label>
          {toggle(
            "honorExplicitHumanImmediately",
            "Escalate explicit human requests immediately",
            controls.honorExplicitHumanImmediately,
          )}
          <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Duplicate match behavior</span>
            <select
              data-testid="control-multiMatchBehavior"
              className={selectClass}
              value={controls.multiMatchBehavior}
              onChange={(e) =>
                dispatch({
                  type: "setControl",
                  field: "multiMatchBehavior",
                  value: e.currentTarget.value,
                })
              }
            >
              <option value="request_identifiers">Request additional identifiers</option>
              <option value="heuristic_most_recent">Heuristic: pick most recent match</option>
            </select>
          </label>
          {toggle(
            "includeStructuredHandoff",
            "Include structured handoff packet",
            controls.includeStructuredHandoff,
          )}
        </>
      ) : variant === "error_propagation" ? (
        <>
          {toggle(
            "localTransientRetry",
            "Retry transient failures locally first",
            controls.localTransientRetry,
          )}
          {toggle(
            "structuredErrorEnvelope",
            "Return structured error envelope",
            controls.structuredErrorEnvelope,
          )}
          {toggle(
            "distinguishEmptyFromFailure",
            "Distinguish valid empty results from access failures",
            controls.distinguishEmptyFromFailure,
          )}
          {toggle(
            "gracefulPartialSynthesis",
            "Proceed with graceful partial synthesis",
            controls.gracefulPartialSynthesis,
          )}
          {toggle(
            "emitCoverageAnnotations",
            "Annotate supported sections vs coverage gaps",
            controls.emitCoverageAnnotations,
          )}
        </>
      ) : variant === "calibration" ? (
        <>
          {toggle(
            "segmentLevelValidation",
            "Validate accuracy by document type & field segment",
            controls.segmentLevelValidation,
          )}
          {toggle(
            "labeledSetCalibration",
            "Calibrate thresholds on labeled validation set",
            controls.labeledSetCalibration,
          )}
          {toggle(
            "routeConflictsToHuman",
            "Route conflicting source values to human review",
            controls.routeConflictsToHuman,
          )}
          <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
            <span className="flex justify-between">
              <span>Stratified random audit sampling</span>
              <span className="font-metrics text-[var(--accent-sand)]">
                {controls.stratifiedSamplingPct}%
              </span>
            </span>
            <input
              type="range"
              data-testid="control-stratifiedSamplingPct"
              min={0}
              max={25}
              value={controls.stratifiedSamplingPct}
              onChange={(e) =>
                dispatch({
                  type: "setControl",
                  field: "stratifiedSamplingPct",
                  value: Number(e.currentTarget.value),
                })
              }
              className="h-7 w-full accent-[var(--accent-sand)]"
            />
          </label>
        </>
      ) : (
        <>
          {toggle(
            "preserveClaimSourceMap",
            "Preserve structured claim-source mappings",
            controls.preserveClaimSourceMap,
          )}
          <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
            <span>Conflicting statistics handling</span>
            <select
              data-testid="control-conflictAnnotationMode"
              className={selectClass}
              value={controls.conflictAnnotationMode}
              onChange={(e) =>
                dispatch({
                  type: "setControl",
                  field: "conflictAnnotationMode",
                  value: e.currentTarget.value,
                })
              }
            >
              <option value="established_vs_contested">
                Well-established vs contested annotation
              </option>
              <option value="pick_single_value">Pick single value silently</option>
            </select>
          </label>
          {toggle(
            "requireTemporalDates",
            "Require publication/collection dates",
            controls.requireTemporalDates,
          )}
          {toggle(
            "formatMatchedRendering",
            "Match format to data type (tables/prose/lists)",
            controls.formatMatchedRendering,
          )}
        </>
      )}
    </section>
  );
}

function CodePanel({
  file,
  focusedLines,
}: {
  file: ReliabilityRouterConfig["files"][number];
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
