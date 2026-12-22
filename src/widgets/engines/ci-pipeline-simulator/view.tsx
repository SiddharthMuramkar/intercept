"use client";

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useMemo } from "react";
import {
  BreakFixPanel,
  BUTTON_PRIMARY,
  BUTTON_QUIET,
  PresetBar,
} from "@/features/lesson/components/widget-chrome";
import { useLessonStore, useWidgetState } from "@/features/lesson/context";
import type { WidgetViewProps } from "@/widgets/registry";
import { buildCliCommand, buildGitHubActionSnippet, engine } from "./engine";
import {
  CI_OUTPUT_FORMATS,
  CI_PERMISSION_MODES,
  type CiPipelineSimulatorConfig,
  type CiPipelineSimulatorState,
  SYSTEM_PROMPT_FLAGS,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

export function CiPipelineSimulatorView(props: WidgetViewProps) {
  const config = props.config as CiPipelineSimulatorConfig;
  const state = useWidgetState<CiPipelineSimulatorState>();
  const dispatch = useLessonStore((s) => s.dispatch);
  const exitSimplerView = useLessonStore((s) => s.exitSimplerView);

  useEffect(() => {
    if (!state.playing) return;
    const id = setInterval(() => dispatch({ type: "tick" }), PLAYBACK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [state.playing, dispatch]);

  const step = config.steps[state.stepIndex] ?? config.steps[0];
  const consequence = engine.describeConsequence(state, config);
  const brokenInvariants = useMemo(
    () => engine.getBrokenInvariants(state, config),
    [state, config],
  );
  const brokenNodeIds = useMemo(
    () =>
      new Set(brokenInvariants.map((b) => b.targetId).filter((id): id is string => Boolean(id))),
    [brokenInvariants],
  );
  const cliCommand = useMemo(() => buildCliCommand(state.settings), [state.settings]);
  const ghaSnippet = useMemo(() => buildGitHubActionSnippet(state.settings), [state.settings]);

  const lastIndex = config.steps.length - 1;
  const focusId = state.focusTarget?.kind === "node" ? state.focusTarget.id : undefined;
  const focusedLines =
    state.focusTarget?.kind === "lines" ? parseFocusedLines(state.focusTarget.id) : null;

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
        <ol className="space-y-2" aria-label="CI pipeline stages">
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
        <button type="button" className={BUTTON_QUIET} onClick={exitSimplerView}>
          Return to full Widget
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4" data-testid="widget-full" data-widget-id={config.widgetId}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-metrics text-[11px] uppercase tracking-[0.08em] text-[var(--accent-sand-dim)]">
            CI Pipeline Simulator · Task 3.6 (v1.2)
          </p>
          <h2 className="mt-1 text-base font-medium text-[var(--ink-primary)]">
            {config.scenarioLabel}
          </h2>
        </div>
        <PresetBar presets={props.presets} />
      </header>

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
        <span
          className="font-metrics ml-auto text-xs text-[var(--ink-muted)]"
          data-testid="step-counter"
        >
          {state.stepIndex + 1} / {config.steps.length}
        </span>
      </fieldset>

      <section
        data-testid="consequence-readout"
        data-status={consequence.status}
        aria-live="polite"
        className={`rounded-[var(--radius-md)] border bg-[var(--bg-elevated)] p-3 ${
          consequence.healthy
            ? "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]"
            : "border-[var(--status-coral)]/60 text-[var(--status-coral)]"
        }`}
      >
        <strong className="text-sm font-medium">{consequence.headline}</strong>
        <p className="mt-1 text-xs leading-[1.55] text-[var(--ink-secondary)]">
          {consequence.detail}
        </p>
      </section>

      <section aria-label="CI pipeline stages" data-testid="ci-pipeline-stages">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {config.nodes.map((node, idx) => {
            const isActive = step?.nodeId === node.id;
            const isHighlighted = focusId === node.id;
            const hasBroken = brokenNodeIds.has(node.id);
            return (
              <button
                key={node.id}
                type="button"
                data-testid={`node-${node.id}`}
                data-highlighted={isHighlighted ? "true" : "false"}
                onClick={() => dispatch({ type: "highlight", nodeId: node.id })}
                className={`rounded-[var(--radius-md)] border p-2.5 text-left transition ${
                  isHighlighted
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] ring-1 ring-[var(--accent-sand)]"
                    : isActive
                      ? "border-[var(--accent-sand-dim)] bg-[var(--bg-elevated)]"
                      : hasBroken
                        ? "border-[var(--status-coral)]/60 bg-[var(--bg-surface)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-metrics text-[10px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                    #{idx + 1} · {node.stage}
                  </span>
                  {hasBroken ? (
                    <span className="font-metrics text-[10px] text-[var(--status-coral)]">
                      issue
                    </span>
                  ) : null}
                </div>
                <div className="mt-1 text-xs font-medium text-[var(--ink-primary)]">
                  {node.label}
                </div>
                <p className="mt-0.5 text-[11px] leading-[1.45] text-[var(--ink-muted)]">
                  {node.summary}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section
        data-testid="ci-command-preview"
        className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
      >
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            className={state.activeTab === "cli" ? BUTTON_PRIMARY : BUTTON_QUIET}
            onClick={() => dispatch({ type: "setTab", tab: "cli" })}
          >
            claude -p CLI
          </button>
          <button
            type="button"
            className={state.activeTab === "github-action" ? BUTTON_PRIMARY : BUTTON_QUIET}
            onClick={() => dispatch({ type: "setTab", tab: "github-action" })}
          >
            GitHub Action @v1
          </button>
        </div>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-[var(--bg-canvas)] p-2.5 text-[11px] leading-[1.55] text-[var(--ink-primary)]">
          {state.activeTab === "cli" ? cliCommand : ghaSnippet}
        </pre>
      </section>

      <section
        aria-label="CI flag controls"
        className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:grid-cols-2"
      >
        {(
          [
            ["printMode", "-p / --print (headless)"],
            ["bareMode", "--bare (skip discovery & hooks)"],
            ["jsonSchemaEnabled", "--json-schema"],
            ["checksIsError", "Check .is_error in jq"],
            ["allowedToolsConfigured", "Scoped --allowedTools"],
            ["reviewMdEnabled", "REVIEW.md enabled"],
            ["independentSession", "Independent review session"],
            ["dedupPriorFindings", "Deduplicate prior findings"],
            ["githubTokenOverride", "Override github_token"],
          ] as const
        ).map(([field, label]) => (
          <label
            key={field}
            className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs text-[var(--ink-secondary)]"
          >
            <span>{label}</span>
            <input
              type="checkbox"
              checked={state.settings[field]}
              onChange={(e) =>
                dispatch({
                  type: "setSetting",
                  field,
                  value: e.currentTarget.checked,
                })
              }
              className="accent-[var(--accent-sand)]"
            />
          </label>
        ))}

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            --output-format
          </span>
          <select
            value={state.settings.outputFormat}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "outputFormat",
                value: e.currentTarget.value as (typeof CI_OUTPUT_FORMATS)[number],
              })
            }
            className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            {CI_OUTPUT_FORMATS.map((fmt) => (
              <option key={fmt} value={fmt}>
                {fmt}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            --permission-mode
          </span>
          <select
            value={state.settings.permissionMode}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "permissionMode",
                value: e.currentTarget.value as (typeof CI_PERMISSION_MODES)[number],
              })
            }
            className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            {CI_PERMISSION_MODES.map((pm) => (
              <option key={pm} value={pm}>
                {pm}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            System Prompt Flag
          </span>
          <select
            value={state.settings.systemPromptFlag}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "systemPromptFlag",
                value: e.currentTarget.value as (typeof SYSTEM_PROMPT_FLAGS)[number],
              })
            }
            className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
          >
            {SYSTEM_PROMPT_FLAGS.map((sf) => (
              <option key={sf} value={sf}>
                {sf === "append"
                  ? "--append-system-prompt (preserve defaults)"
                  : sf === "replace"
                    ? "--system-prompt (replace defaults)"
                    : "none"}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            --max-turns (0 = uncapped)
          </span>
          <input
            type="number"
            min={0}
            max={200}
            value={state.settings.maxTurns}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "maxTurns",
                value: Number(e.currentTarget.value),
              })
            }
            className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
          />
        </label>

        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
            --max-budget-usd (0 = uncapped)
          </span>
          <input
            type="number"
            min={0}
            max={500}
            step={0.5}
            value={state.settings.maxBudgetUsd}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "maxBudgetUsd",
                value: Number(e.currentTarget.value),
              })
            }
            className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
          />
        </label>
      </section>

      <section
        data-testid="file-preview"
        className="space-y-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
      >
        {config.files.map((file) => (
          <div key={file.fileId}>
            <p className="font-metrics mb-1 text-[11px] text-[var(--accent-sand-dim)]">
              {file.filename}
            </p>
            <pre className="overflow-x-auto rounded bg-[var(--bg-canvas)] p-2 text-[11px] leading-[1.5]">
              {file.lines.map((line, idx) => {
                const lineNum = idx + 1;
                const activeLine =
                  focusedLines?.fileId === file.fileId &&
                  lineNum >= focusedLines.start &&
                  lineNum <= focusedLines.end;
                return (
                  <div
                    key={`${file.fileId}-${lineNum}`}
                    data-highlighted={activeLine ? "true" : "false"}
                    className={
                      activeLine
                        ? "bg-[var(--accent-sand)]/20 text-[var(--ink-primary)]"
                        : "text-[var(--ink-secondary)]"
                    }
                  >
                    <span className="font-metrics mr-3 inline-block w-5 select-none text-right text-[var(--ink-muted)]">
                      {lineNum}
                    </span>
                    {line}
                  </div>
                );
              })}
            </pre>
          </div>
        ))}
      </section>

      {config.runtimeNotes.length > 0 ? (
        <section
          data-testid="widget-runtime-notes"
          className="rounded-[var(--radius-md)] border border-[var(--accent-sand-dim)]/40 bg-[var(--bg-elevated)] p-3"
        >
          <p className="font-metrics text-[10px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
            Runtime Notes (Excluded from Exam Grading)
          </p>
          <ul className="mt-1.5 space-y-1.5 text-xs text-[var(--ink-secondary)]">
            {config.runtimeNotes.map((note) => (
              <li key={note.id}>
                <strong className="text-[var(--ink-primary)]">
                  {note.id}: {note.title}
                </strong>{" "}
                — {note.runtimeBehavior}{" "}
                <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                  (verified {note.verifiedAt})
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <BreakFixPanel goalSpec={props.goalSpec} skipToTestHref={props.skipToTestHref} />
    </div>
  );
}
