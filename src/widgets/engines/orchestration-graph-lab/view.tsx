"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { engine, getNodeLabel } from "./engine";
import type {
  OrchestrationGraphLabConfig,
  OrchestrationGraphState,
  OrchestrationSettingField,
  OrchestrationSettings,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

// Lazy-load @xyflow/react + @dagrejs/dagre so graph layout never bloats the initial Lesson chunk.
const LazyFlowCanvas = dynamic(
  () => import("./flow-canvas").then((mod) => ({ default: mod.OrchestrationFlowCanvas })),
  {
    ssr: false,
    loading: () => (
      <div
        data-testid="orchestration-flow-loading"
        className="flex h-[300px] items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)] text-xs text-[var(--ink-muted)]"
      >
        Loading interactive DAG layout…
      </div>
    ),
  },
);

const STATUS_STYLE_HEALTHY = "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]";
const STATUS_STYLE_RUNNING = "border-[var(--status-cobalt)]/50 text-[var(--status-cobalt)]";
const STATUS_STYLE_BROKEN = "border-[var(--status-coral)]/60 text-[var(--status-coral)]";

const STATUS_LABELS: Record<string, string> = {
  running: "Running",
  healthy: "Healthy",
  missing_spawn_tool: "Spawn blocked",
  context_loss: "Context isolated",
  serialized_latency: "Serialized fan-out",
  narrow_coverage: "Coverage gap",
  attention_dilution: "Attention dilution",
  stale_context: "Stale session",
  disk_mismatch: "Disk mismatch",
};

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) {
    return null;
  }
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) {
    return null;
  }
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

export function OrchestrationGraphLabView(props: WidgetViewProps) {
  const config = props.config as OrchestrationGraphLabConfig;
  const state = useWidgetState<OrchestrationGraphState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) {
      return;
    }
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const consequence = engine.describeConsequence(state, config);
  const lastIndex = config.steps.length - 1;
  const activeEdgeIds = useMemo(() => new Set(step?.activeEdgeIds ?? []), [step]);
  const brokenNodeIds = useMemo(
    () =>
      new Set(
        engine
          .getBrokenInvariants(state, config)
          .map((item) => item.targetId)
          .filter((id): id is string => Boolean(id)),
      ),
    [state, config],
  );
  const focusId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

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
        <ol className="space-y-2" aria-label="Orchestration steps in plain order">
          {config.steps.map((s) => {
            const isCurrent = s.stepIndex === state.stepIndex;
            return (
              <li
                key={s.stepIndex}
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
      <PresetBar presets={props.presets} />

      <LazyFlowCanvas
        nodes={config.nodes}
        edges={config.edges}
        rankdir={config.rankdir}
        activeNodeId={step?.nodeId}
        activeEdgeIds={activeEdgeIds}
        focusNodeId={focusId}
        brokenNodeIds={brokenNodeIds}
        onSelectNode={(nodeId) => dispatch({ type: "highlight", nodeId })}
      />

      {/* Keyboard- and frame-1-accessible node strip sharing state with the lazy DAG canvas. */}
      <ol
        aria-label={`${config.scenarioLabel} nodes`}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4"
        data-testid="graph-nodes"
      >
        {config.nodes.map((node) => {
          const isActive = node.id === step?.nodeId;
          const isFocused = node.id === focusId;
          const isBroken = brokenNodeIds.has(node.id);
          return (
            <li key={node.id}>
              <button
                type="button"
                id={`widget-node-${node.id}`}
                data-testid={`node-${node.id}`}
                data-active={isActive}
                data-highlighted={isFocused}
                data-broken={isBroken}
                aria-current={isActive ? "step" : undefined}
                aria-pressed={isFocused}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`flex min-h-[54px] w-full flex-col items-start justify-between gap-1 rounded-[var(--radius-md)] border p-2.5 text-left text-xs transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] ring-2 ring-[var(--accent-sand)]"
                    : isActive
                      ? "border-[var(--status-cobalt)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                }`}
              >
                <span className="text-[var(--ink-primary)]">{node.label}</span>
                <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                  {node.isIsolated ? "isolated" : node.role}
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
          <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
            {getNodeLabel(config, step?.nodeId ?? "")}
          </span>
        </div>
        <h3 className="text-sm font-medium text-[var(--ink-primary)]">{step?.title}</h3>
        <p className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">{step?.summary}</p>
      </section>

      {playback}
      <ConsequenceReadout consequence={consequence} />

      <div className="grid gap-4 xl:grid-cols-2">
        <CodePanel config={config} focusedLines={focusedLines} />
        <SettingsPanel fields={config.activeSettingFields} settings={state.settings} />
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
  const tone =
    consequence.status === "healthy"
      ? STATUS_STYLE_HEALTHY
      : consequence.status === "running"
        ? STATUS_STYLE_RUNNING
        : STATUS_STYLE_BROKEN;
  return (
    <section
      aria-label="Live consequence"
      data-testid="consequence-readout"
      data-status={consequence.status}
      aria-live="polite"
      className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-terminal)] p-3 ${tone}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-metrics text-[11px] uppercase tracking-[0.06em]">
          {STATUS_LABELS[consequence.status] ?? consequence.status}
        </span>
        <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
          rounds {consequence.rounds} · isolated subagents {consequence.isolatedSubagents}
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
  config: OrchestrationGraphLabConfig;
  focusedLines: { fileId: string; start: number; end: number } | null;
}) {
  const file = config.files[0];
  const firstFocusedRef = useRef<HTMLDivElement | null>(null);
  const focusKey = focusedLines ? `${focusedLines.fileId}:${focusedLines.start}` : "";

  useEffect(() => {
    if (focusKey) {
      firstFocusedRef.current?.scrollIntoView?.({ block: "nearest", behavior: "auto" });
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
          return (
            <div
              key={`${file.fileId}-${lineNumber}`}
              ref={focused && lineNumber === focusedLines?.start ? firstFocusedRef : undefined}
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

const SELECT_CLASS =
  "min-h-[36px] w-full rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-terminal)] px-2 text-xs text-[var(--ink-primary)]";

function SettingsPanel({
  fields,
  settings,
}: {
  fields: readonly OrchestrationSettingField[];
  settings: OrchestrationSettings;
}) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const active = new Set(fields);
  return (
    <section
      aria-label="Orchestration settings"
      data-testid="settings-panel"
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Orchestration contract
      </p>

      {active.has("coordinatorIncludesTask") ? (
        <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            data-testid="setting-coordinatorIncludesTask"
            className="h-4 w-4 accent-[var(--accent-sand)]"
            checked={settings.coordinatorIncludesTask}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "coordinatorIncludesTask",
                value: e.currentTarget.checked,
              })
            }
          />
          <span>Include &quot;Task&quot; in coordinator allowedTools</span>
        </label>
      ) : null}

      {active.has("fanoutMode") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Subagent dispatch pattern</span>
          <select
            data-testid="setting-fanoutMode"
            className={SELECT_CLASS}
            value={settings.fanoutMode}
            onChange={(e) =>
              dispatch({ type: "setSetting", field: "fanoutMode", value: e.currentTarget.value })
            }
          >
            <option value="parallel_single_turn">Parallel single-turn fan-out</option>
            <option value="sequential_turns">Sequential (one Task per turn)</option>
            <option value="fixed_full_pipeline">Fixed full pipeline regardless of query</option>
          </select>
        </label>
      ) : null}

      {active.has("contextHandoff") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Subagent context handoff</span>
          <select
            data-testid="setting-contextHandoff"
            className={SELECT_CLASS}
            value={settings.contextHandoff}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "contextHandoff",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="explicit_structured">Explicit structured findings &amp; metadata</option>
            <option value="assume_inherited">Assume automatic history inheritance</option>
          </select>
        </label>
      ) : null}

      {active.has("breadthPartitioning") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Coordinator scope partitioning</span>
          <select
            data-testid="setting-breadthPartitioning"
            className={SELECT_CLASS}
            value={settings.breadthPartitioning}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "breadthPartitioning",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="non_overlapping">Non-overlapping breadth + gap refinement</option>
            <option value="narrow_overlapping">Narrow / overlapping delegated subtasks</option>
          </select>
        </label>
      ) : null}

      {active.has("decompositionStrategy") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Task decomposition strategy</span>
          <select
            data-testid="setting-decompositionStrategy"
            className={SELECT_CLASS}
            value={settings.decompositionStrategy}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "decompositionStrategy",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="adaptive_or_chained">Per-file passes + cross-file / adaptive</option>
            <option value="monolithic_single_pass">Single monolithic prompt pass</option>
            <option value="parallel_tightly_coupled">Parallelize tightly coupled edits</option>
          </select>
        </label>
      ) : null}

      {active.has("sessionStrategy") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Session continuation strategy</span>
          <select
            data-testid="setting-sessionStrategy"
            className={SELECT_CLASS}
            value={settings.sessionStrategy}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "sessionStrategy",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="named_resume">Named --resume with targeted diffs</option>
            <option value="fork_session">Branch via fork_session</option>
            <option value="fresh_structured_summary">Fresh session + structured summary</option>
            <option value="blind_resume_stale">Blindly resume stale session</option>
          </select>
        </label>
      ) : null}

      {active.has("filesystemNote") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Filesystem state expectation</span>
          <select
            data-testid="setting-filesystemNote"
            className={SELECT_CLASS}
            value={settings.filesystemNote}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "filesystemNote",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="explicit_diff_hint">Track disk separately (checkpointing/git)</option>
            <option value="none">No external file modifications</option>
            <option value="assumed_reverted_by_fork">Assume fork_session reverts disk edits</option>
          </select>
        </label>
      ) : null}

      <p className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
        Changes re-evaluate the DAG and consequence readout instantly.
      </p>
    </section>
  );
}
