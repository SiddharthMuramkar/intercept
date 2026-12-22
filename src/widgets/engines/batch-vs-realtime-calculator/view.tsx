"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { engine } from "./engine";
import {
  API_LANES,
  type ApiLane,
  type BatchVsRealtimeConfig,
  type BatchVsRealtimeState,
  CADENCE_OPTIONS,
  MAX_BATCH_WINDOW_HOURS,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const STATUS_STYLES: Record<string, string> = {
  healthy: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  blocking_sla_violation: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  multi_turn_unsupported: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  order_corruption: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  sla_cadence_miss: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  full_batch_waste: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  unvalidated_prompt_risk: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  oversized_retry_loop: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  sync_for_async_waste: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
};

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

export function BatchVsRealtimeCalculatorView(props: WidgetViewProps) {
  const config = props.config as BatchVsRealtimeConfig;
  const state = useWidgetState<BatchVsRealtimeState>();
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
  const brokenTargets = new Set(
    engine
      .serializeForTutor(state, config, "lesson")
      .brokenInvariants.map((i) => i.targetId)
      .filter(Boolean),
  );
  const focusNodeId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

  const timelineTotal = Math.max(config.slaWindowHours, consequence.worstCaseHours, 1);
  const cadencePct = Math.round((state.settings.cadenceHours / timelineTotal) * 100);
  const batchWindowPct = Math.round((MAX_BATCH_WINDOW_HOURS / timelineTotal) * 100);
  const retryPct = Math.round((config.retryBufferHours / timelineTotal) * 100);
  const slaMarkerPct = Math.round((config.slaWindowHours / timelineTotal) * 100);

  const laneRows: {
    field: "preMergeLane" | "multiTurnLane" | "overnightLane";
    label: string;
    constraint: string;
  }[] = [
    {
      field: "preMergeLane",
      label: "Blocking pre-merge PR check",
      constraint: "Needs immediate pass/fail feedback",
    },
    {
      field: "multiTurnLane",
      label: "Multi-turn tool investigation",
      constraint: "Pauses between client tool calls",
    },
    {
      field: "overnightLane",
      label: "Overnight bulk doc extraction",
      constraint: "Tolerates async completion within SLA",
    },
  ];

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      data-testid="batch-vs-realtime-calculator"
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
        data-testid="batch-consequence"
        data-status={consequence.status}
        aria-live="polite"
        className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-4 py-3 ${
          STATUS_STYLES[consequence.status] ?? "border-[var(--border-default)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">{consequence.headline}</span>
          <span className="font-metrics text-xs tabular-nums">
            Worst-case: {consequence.worstCaseHours}h / SLA: {config.slaWindowHours}h (
            {consequence.slaHeadroomHours >= 0
              ? `+${consequence.slaHeadroomHours}h headroom`
              : `${consequence.slaHeadroomHours}h over`}
            )
          </span>
        </div>
        <p className="text-xs leading-[1.5] text-[var(--ink-secondary)]">{consequence.detail}</p>
        <p className="font-metrics text-[11px] text-[var(--ink-muted)]">
          {consequence.costClassLabel}
        </p>
      </div>

      {/* Stage Strip */}
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Batch architecture stages">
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
                className={`w-full rounded-[var(--radius-sm)] border px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--ink-primary)]"
                    : isBroken
                      ? "border-[var(--status-coral)]/60 bg-[var(--bg-surface)] text-[var(--status-coral)]"
                      : isStepNode
                        ? "border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                        : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {node.label}
              </button>
            </li>
          );
        })}
      </ol>

      {/* Accessible SVG SLA Timeline */}
      <section
        aria-label="Async batch SLA window timeline"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[var(--ink-primary)]">
            Cadence + 24h max batch window + retry buffer
          </span>
          <span className="font-metrics text-[11px] tabular-nums text-[var(--ink-muted)]">
            {state.settings.cadenceHours}h + {MAX_BATCH_WINDOW_HOURS}h + {config.retryBufferHours}h
            = {consequence.worstCaseHours}h
          </span>
        </div>
        <div
          className="relative h-6 w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)]"
          role="img"
          aria-label={`Worst-case completion ${consequence.worstCaseHours} hours compared to ${config.slaWindowHours}-hour SLA`}
        >
          <div className="flex h-full w-full">
            <div
              style={{ width: `${cadencePct}%` }}
              className="h-full bg-[var(--status-cobalt)]/60"
              title={`Cadence wait: ${state.settings.cadenceHours}h`}
            />
            <div
              style={{ width: `${batchWindowPct}%` }}
              className="h-full bg-[var(--accent-sand)]/60"
              title={`Max batch processing window: ${MAX_BATCH_WINDOW_HOURS}h`}
            />
            <div
              style={{ width: `${retryPct}%` }}
              className="h-full bg-[var(--status-amber)]/65"
              title={`Retry buffer: ${config.retryBufferHours}h`}
            />
          </div>
          <div
            style={{ left: `${slaMarkerPct}%` }}
            className="absolute inset-y-0 w-0.5 bg-[var(--status-coral)]"
            title={`SLA deadline: ${config.slaWindowHours}h`}
          />
        </div>
        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--ink-muted)]">
          <span>Blue: submission cadence</span>
          <span>Sand: 24h max batch window (no SLA)</span>
          <span>Amber: selective retry buffer</span>
          <span>Coral line: {config.slaWindowHours}h SLA deadline</span>
        </div>
      </section>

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

      {/* Lane Routing Controls */}
      <section
        aria-label="Workload lane routing"
        className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <h3 className="text-xs font-medium uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Express Lane (Sync API) vs Cargo Freight (Message Batches)
        </h3>
        <div className="space-y-2">
          {laneRows.map((row) => (
            <div
              key={row.field}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2"
            >
              <div>
                <p className="text-xs font-medium text-[var(--ink-primary)]">{row.label}</p>
                <p className="text-[11px] text-[var(--ink-muted)]">{row.constraint}</p>
              </div>
              <fieldset className="m-0 flex gap-1 border-0 p-0" aria-label={row.label}>
                {API_LANES.map((lane: ApiLane) => (
                  <button
                    key={lane}
                    type="button"
                    data-testid={`lane-${row.field}-${lane}`}
                    aria-pressed={state.settings[row.field] === lane}
                    onClick={() => dispatch({ type: "setSetting", field: row.field, value: lane })}
                    className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 capitalize ${
                      state.settings[row.field] === lane
                        ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                        : ""
                    }`}
                  >
                    {lane === "sync" ? "Sync" : "Batch"}
                  </button>
                ))}
              </fieldset>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-xs text-[var(--ink-primary)]">Batch submission cadence</span>
          <fieldset
            className="m-0 flex flex-wrap gap-1 border-0 p-0"
            aria-label="Submission cadence hours"
          >
            {CADENCE_OPTIONS.map((hrs) => (
              <button
                key={hrs}
                type="button"
                data-testid={`cadence-${hrs}`}
                aria-pressed={state.settings.cadenceHours === hrs}
                onClick={() => dispatch({ type: "setSetting", field: "cadenceHours", value: hrs })}
                className={`${BUTTON_QUIET} font-metrics !min-h-[30px] !px-2.5 tabular-nums ${
                  state.settings.cadenceHours === hrs
                    ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                    : ""
                }`}
              >
                {hrs}h
              </button>
            ))}
          </fieldset>
        </div>

        <div className="grid gap-2 pt-1 sm:grid-cols-2">
          <label className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-2">
            <input
              type="checkbox"
              data-testid="toggle-custom-id"
              checked={state.settings.correlationMode === "custom_id"}
              onChange={(event) =>
                dispatch({
                  type: "setSetting",
                  field: "correlationMode",
                  value: event.currentTarget.checked ? "custom_id" : "array_index_order",
                })
              }
              className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
            />
            <span className="text-xs text-[var(--ink-primary)]">
              Correlate unordered results via <code>custom_id</code>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-2">
            <input
              type="checkbox"
              data-testid="toggle-selective-retry"
              checked={state.settings.retryPolicy === "selective_failed_custom_ids"}
              onChange={(event) =>
                dispatch({
                  type: "setSetting",
                  field: "retryPolicy",
                  value: event.currentTarget.checked
                    ? "selective_failed_custom_ids"
                    : "resubmit_entire_batch",
                })
              }
              className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
            />
            <span className="text-xs text-[var(--ink-primary)]">
              Retry only failed <code>custom_id</code>s
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-2">
            <input
              type="checkbox"
              data-testid="toggle-sync-sample"
              checked={state.settings.preBatchSyncSample}
              onChange={(event) =>
                dispatch({
                  type: "setSetting",
                  field: "preBatchSyncSample",
                  value: event.currentTarget.checked,
                })
              }
              className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
            />
            <span className="text-xs text-[var(--ink-primary)]">
              Refine prompt on small sync sample first
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-2">
            <input
              type="checkbox"
              data-testid="toggle-chunk-oversized"
              checked={state.settings.chunkOversizedDocs}
              onChange={(event) =>
                dispatch({
                  type: "setSetting",
                  field: "chunkOversizedDocs",
                  value: event.currentTarget.checked,
                })
              }
              className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
            />
            <span className="text-xs text-[var(--ink-primary)]">
              Chunk oversized docs before retrying
            </span>
          </label>
        </div>
      </section>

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
