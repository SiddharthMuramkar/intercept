"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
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
  type SchemaPipelineSettingField,
  type SchemaRetryPipelineConfig,
  type SchemaRetryPipelineState,
  TOOL_CHOICE_MODES,
  type ToolChoiceMode,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const STATUS_STYLES: Record<string, string> = {
  healthy: "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]",
  conflict_flagged: "border-[var(--status-cobalt)]/50 text-[var(--status-cobalt)]",
  syntax_error: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  fabricated_field: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  enum_forced_guess: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
  semantic_mismatch_missed: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  hallucination_retry_loop: "border-[var(--status-coral)]/60 text-[var(--status-coral)]",
  blind_retry: "border-[var(--status-amber)]/60 text-[var(--status-amber)]",
};

const TOOL_CHOICE_LABELS: Readonly<Record<ToolChoiceMode, string>> = {
  auto: "auto (unforced)",
  any: "any tool",
  forced_tool: "named tool",
};

const BOOLEAN_CONTROLS: readonly {
  field: Exclude<SchemaPipelineSettingField, "toolChoiceMode" | "maxRetries">;
  label: string;
  description: string;
}[] = [
  {
    field: "nullableOptionalFields",
    label: "Nullable absent fields",
    description: "Permit null on optional fields that may be absent from source documents.",
  },
  {
    field: "extensibleAmbiguityEnum",
    label: 'Extensible "unclear" / "other" + detail',
    description: "Avoid forcing novel values into an inaccurate closed enum.",
  },
  {
    field: "semanticCrossCheck",
    label: "Calculated vs stated total check",
    description: "Extract calculated_total, stated_total, and conflict_detected together.",
  },
  {
    field: "retryWithErrorFeedback",
    label: "Retry with error feedback",
    description: "Include source doc, failed JSON, and exact validation errors on retry.",
  },
  {
    field: "skipAbsentDataRetry",
    label: "Stop retries on absent source data",
    description: "Return null instead of looping when information is missing from the source.",
  },
  {
    field: "trackDetectedPattern",
    label: "Record detected_pattern metadata",
    description: "Enable systematic analysis of false-positive dismissal clusters.",
  },
];

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

export function SchemaRetryPipelineView(props: WidgetViewProps) {
  const config = props.config as SchemaRetryPipelineConfig;
  const state = useWidgetState<SchemaRetryPipelineState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const lastIndex = config.steps.length - 1;
  const activeDoc = config.documents.find((d) => d.id === state.docId) ?? config.documents[0];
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

  return (
    <section
      className="flex min-w-0 flex-col gap-4"
      data-testid="schema-retry-pipeline"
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
        data-testid="schema-consequence"
        data-status={consequence.status}
        aria-live="polite"
        className={`space-y-1 rounded-[var(--radius-md)] border bg-[var(--bg-surface)] px-4 py-3 ${
          STATUS_STYLES[consequence.status] ?? "border-[var(--border-default)]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">{consequence.headline}</span>
          <span className="font-metrics text-xs tabular-nums">
            Syntax: {consequence.syntaxValid ? "PASS" : "FAIL"} · Semantic:{" "}
            {consequence.semanticValid ? "PASS" : "FAIL"} · Retries: {consequence.retriesExecuted}
          </span>
        </div>
        <p className="text-xs leading-[1.5] text-[var(--ink-secondary)]">{consequence.detail}</p>
      </div>

      {/* Horizontal Flow Pipeline */}
      <ol className="flex flex-wrap items-center gap-1.5" aria-label="Extraction pipeline stages">
        {config.nodes.map((node, idx) => {
          const isStepNode = step?.nodeId === node.id;
          const isFocused = focusNodeId === node.id;
          const isBroken = brokenTargets.has(node.id);
          return (
            <li key={node.id} className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid={`node-${node.id}`}
                data-active={isStepNode}
                data-focused={isFocused}
                data-broken={isBroken}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`rounded-[var(--radius-sm)] border px-2.5 py-2 text-xs font-medium transition-colors ${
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
              {idx < config.nodes.length - 1 ? (
                <ArrowRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]"
                  aria-hidden="true"
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {/* Document selector */}
      <fieldset aria-label="Test document" className="m-0 flex flex-wrap gap-1.5 border-0 p-0">
        {config.documents.map((doc) => (
          <button
            key={doc.id}
            type="button"
            data-testid={`doc-${doc.id}`}
            aria-pressed={state.docId === doc.id}
            onClick={() => dispatch({ type: "setDoc", docId: doc.id })}
            className={`${BUTTON_QUIET} !min-h-[32px] ${
              state.docId === doc.id
                ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                : ""
            }`}
          >
            {doc.label}
          </button>
        ))}
      </fieldset>

      {activeDoc ? (
        <div className="rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics mr-2 text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            Source excerpt
          </span>
          {activeDoc.excerpt}
        </div>
      ) : null}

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
          <span className="sr-only">Scrub through pipeline stages</span>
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
        aria-label="Extraction pipeline controls"
        className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--ink-primary)]">
            Extraction <code>tool_choice</code>
          </span>
          <fieldset
            className="m-0 flex flex-wrap gap-1.5 border-0 p-0"
            aria-label="tool_choice mode"
          >
            {TOOL_CHOICE_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                data-testid={`tool-choice-${mode}`}
                aria-pressed={state.settings.toolChoiceMode === mode}
                onClick={() =>
                  dispatch({ type: "setSetting", field: "toolChoiceMode", value: mode })
                }
                className={`${BUTTON_QUIET} !min-h-[30px] !px-2.5 ${
                  state.settings.toolChoiceMode === mode
                    ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
                    : ""
                }`}
              >
                {TOOL_CHOICE_LABELS[mode]}
              </button>
            ))}
          </fieldset>
        </div>

        <label className="flex items-center justify-between gap-3 text-xs text-[var(--ink-secondary)]">
          <span>
            Max validation retries:{" "}
            <strong className="font-metrics tabular-nums text-[var(--ink-primary)]">
              {state.settings.maxRetries}
            </strong>
          </span>
          <input
            type="range"
            data-testid="max-retries-slider"
            min={0}
            max={3}
            step={1}
            value={state.settings.maxRetries}
            onChange={(event) =>
              dispatch({
                type: "setSetting",
                field: "maxRetries",
                value: Number(event.currentTarget.value),
              })
            }
            className="h-8 w-36 accent-[var(--accent-sand)]"
          />
        </label>

        <div className="grid gap-2 sm:grid-cols-2">
          {BOOLEAN_CONTROLS.map((ctrl) => (
            <label
              key={ctrl.field}
              className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-2.5 py-2"
            >
              <input
                type="checkbox"
                data-testid={`toggle-${ctrl.field}`}
                checked={state.settings[ctrl.field]}
                onChange={(event) =>
                  dispatch({
                    type: "setSetting",
                    field: ctrl.field,
                    value: event.currentTarget.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 accent-[var(--accent-sand)]"
              />
              <span className="min-w-0">
                <span className="block text-xs font-medium text-[var(--ink-primary)]">
                  {ctrl.label}
                </span>
                <span className="block text-[11px] leading-[1.4] text-[var(--ink-muted)]">
                  {ctrl.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </section>

      {/* Output Preview */}
      <section
        aria-label="Simulated extraction output"
        className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] p-3"
      >
        <p className="mb-1.5 font-mono text-[11px] text-[var(--ink-muted)]">
          Simulated extraction payload
        </p>
        <pre
          data-testid="extraction-preview"
          className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-[1.5] text-[var(--ink-primary)]"
        >
          {consequence.outputPreview}
        </pre>
      </section>

      {/* Schema / Source files */}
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
