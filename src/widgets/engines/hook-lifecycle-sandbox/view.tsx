"use client";

import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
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
  HookLifecycleSandboxConfig,
  HookLifecycleState,
  HookSettingField,
  HookSettings,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const STATUS_STYLE_HEALTHY = "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]";
const STATUS_STYLE_RUNNING = "border-[var(--status-cobalt)]/50 text-[var(--status-cobalt)]";
const STATUS_STYLE_BROKEN = "border-[var(--status-coral)]/60 text-[var(--status-coral)]";

const STATUS_LABELS: Record<string, string> = {
  running: "Running",
  blocked_deterministically: "Blocked (hook)",
  blocked_by_deny_rule: "Blocked (deny rule)",
  probabilistic_bypass: "Bypass risk",
  side_effect_leaked: "Side effect leaked",
  exit_code_non_blocking: "Fail-open exit code",
  allowed_tools_trap: "allowedTools trap",
  updated_input_truncated: "Input truncated",
  unnormalized_output: "Unnormalized output",
  bare_handoff: "Bare handoff",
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

export function HookLifecycleSandboxView(props: WidgetViewProps) {
  const config = props.config as HookLifecycleSandboxConfig;
  const state = useWidgetState<HookLifecycleState>();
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
        <ol className="space-y-2" aria-label="Hook lifecycle steps in plain order">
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

      <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)] p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-metrics text-[var(--accent-sand)]">
            {config.sampleToolCall.toolName}({config.sampleToolCall.argsSummary})
          </span>
          <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
            {consequence.sideEffectExecuted ? "side effect executed" : "side effect prevented"}
          </span>
        </div>
        <p className="mt-1 text-[var(--ink-secondary)]">{config.sampleToolCall.policyViolation}</p>
      </div>

      <ol
        aria-label={`${config.scenarioLabel} pipeline stages`}
        className="grid grid-cols-2 gap-2 sm:grid-cols-3"
        data-testid="hook-stages"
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
                className={`flex min-h-[58px] w-full flex-col items-start justify-between gap-1 rounded-[var(--radius-md)] border p-2.5 text-left text-xs transition-colors ${
                  isFocused
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] ring-2 ring-[var(--accent-sand)]"
                    : isActive
                      ? "border-[var(--status-cobalt)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                }`}
              >
                <span className="text-[var(--ink-primary)]">{node.label}</span>
                <span className="font-metrics text-[10px] text-[var(--ink-muted)]">
                  {node.phase}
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
  const tone = consequence.healthy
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
      className={`space-y-1.5 rounded-[var(--radius-md)] border bg-[var(--bg-terminal)] p-3 ${tone}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-metrics text-[11px] uppercase tracking-[0.06em]">
          {STATUS_LABELS[consequence.status] ?? consequence.status}
        </span>
        <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
          effective: {consequence.effectiveDecision}
        </span>
      </div>
      <p className="text-sm font-medium">{consequence.headline}</p>
      <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">{consequence.detail}</p>
      <p
        data-testid="precedence-trace"
        className="font-metrics truncate pt-0.5 text-[11px] text-[var(--ink-muted)]"
      >
        {consequence.precedenceTrace}
      </p>
    </section>
  );
}

function CodePanel({
  config,
  focusedLines,
}: {
  config: HookLifecycleSandboxConfig;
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
  fields: readonly HookSettingField[];
  settings: HookSettings;
}) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const active = new Set(fields);
  return (
    <section
      aria-label="Hook and permission settings"
      data-testid="settings-panel"
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-3"
    >
      <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
        Enforcement &amp; hook contract
      </p>

      {active.has("enforcementLayer") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Enforcement mechanism</span>
          <select
            data-testid="setting-enforcementLayer"
            className={SELECT_CLASS}
            value={settings.enforcementLayer}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "enforcementLayer",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="settings_deny_and_hook">PreToolUse hook + deny rules</option>
            <option value="pre_tool_use_hook">PreToolUse hook only</option>
            <option value="claude_md_preference">CLAUDE.md preference only</option>
            <option value="prompt_only">System prompt wording only</option>
          </select>
        </label>
      ) : null}

      {active.has("hookStage") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Hook lifecycle event</span>
          <select
            data-testid="setting-hookStage"
            className={SELECT_CLASS}
            value={settings.hookStage}
            onChange={(e) =>
              dispatch({ type: "setSetting", field: "hookStage", value: e.currentTarget.value })
            }
          >
            <option value="PreToolUse">PreToolUse (before execution)</option>
            <option value="PostToolUse">PostToolUse (after execution)</option>
            <option value="Stop">Stop (after turn ends)</option>
          </select>
        </label>
      ) : null}

      {active.has("hookDecision") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Primary hook decision</span>
          <select
            data-testid="setting-hookDecision"
            className={SELECT_CLASS}
            value={settings.hookDecision}
            onChange={(e) =>
              dispatch({ type: "setSetting", field: "hookDecision", value: e.currentTarget.value })
            }
          >
            <option value="deny">deny</option>
            <option value="defer">defer</option>
            <option value="ask">ask</option>
            <option value="allow">allow</option>
            <option value="none">none ({})</option>
          </select>
        </label>
      ) : null}

      {active.has("secondaryHookDecision") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Secondary hook decision (precedence)</span>
          <select
            data-testid="setting-secondaryHookDecision"
            className={SELECT_CLASS}
            value={settings.secondaryHookDecision}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "secondaryHookDecision",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="none">none ({})</option>
            <option value="allow">allow</option>
            <option value="ask">ask</option>
            <option value="defer">defer</option>
            <option value="deny">deny</option>
          </select>
        </label>
      ) : null}

      {active.has("exitCode") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Shell hook exit code</span>
          <select
            data-testid="setting-exitCode"
            className={SELECT_CLASS}
            value={String(settings.exitCode)}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "exitCode",
                value: Number(e.currentTarget.value),
              })
            }
          >
            <option value="0">0 (success — JSON applies)</option>
            <option value="1">1 (non-blocking unless onFailure=block)</option>
            <option value="2">2 (blocking error — overrides allow)</option>
          </select>
        </label>
      ) : null}

      {active.has("stdoutFormat") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Stdout format</span>
          <select
            data-testid="setting-stdoutFormat"
            className={SELECT_CLASS}
            value={settings.stdoutFormat}
            onChange={(e) =>
              dispatch({ type: "setSetting", field: "stdoutFormat", value: e.currentTarget.value })
            }
          >
            <option value="valid_json">valid JSON</option>
            <option value="invalid_json">invalid JSON</option>
            <option value="plain_text">plain text / empty</option>
          </select>
        </label>
      ) : null}

      {active.has("onFailure") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>onFailure behavior</span>
          <select
            data-testid="setting-onFailure"
            className={SELECT_CLASS}
            value={settings.onFailure}
            onChange={(e) =>
              dispatch({ type: "setSetting", field: "onFailure", value: e.currentTarget.value })
            }
          >
            <option value="block">block (fail closed)</option>
            <option value="continue">continue (fail open)</option>
          </select>
        </label>
      ) : null}

      {active.has("updatedInputMode") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>PreToolUse updatedInput mode</span>
          <select
            data-testid="setting-updatedInputMode"
            className={SELECT_CLASS}
            value={settings.updatedInputMode}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "updatedInputMode",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="full_object">Full input object (all required fields)</option>
            <option value="partial_delta">Only changed keys (drops unchanged fields)</option>
          </select>
        </label>
      ) : null}

      {active.has("handoffPayloadMode") ? (
        <label className="block space-y-1 text-xs text-[var(--ink-secondary)]">
          <span>Human escalation payload</span>
          <select
            data-testid="setting-handoffPayloadMode"
            className={SELECT_CLASS}
            value={settings.handoffPayloadMode}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "handoffPayloadMode",
                value: e.currentTarget.value,
              })
            }
          >
            <option value="structured_summary">Structured summary (root cause + actions)</option>
            <option value="bare_escalation">Bare ticket escalation (no context)</option>
          </select>
        </label>
      ) : null}

      {active.has("denyRuleActive") ? (
        <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            data-testid="setting-denyRuleActive"
            className="h-4 w-4 accent-[var(--accent-sand)]"
            checked={settings.denyRuleActive}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "denyRuleActive",
                value: e.currentTarget.checked,
              })
            }
          />
          <span>Settings deny / disallowedTools rule active</span>
        </label>
      ) : null}

      {active.has("allowedToolsOnly") ? (
        <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            data-testid="setting-allowedToolsOnly"
            className="h-4 w-4 accent-[var(--accent-sand)]"
            checked={settings.allowedToolsOnly}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "allowedToolsOnly",
                value: e.currentTarget.checked,
              })
            }
          />
          <span>Rely on allowedTools alone (trap: does not restrict)</span>
        </label>
      ) : null}

      {active.has("normalizeOutput") ? (
        <label className="flex min-h-[36px] items-center gap-2 text-xs text-[var(--ink-secondary)]">
          <input
            type="checkbox"
            data-testid="setting-normalizeOutput"
            className="h-4 w-4 accent-[var(--accent-sand)]"
            checked={settings.normalizeOutput}
            onChange={(e) =>
              dispatch({
                type: "setSetting",
                field: "normalizeOutput",
                value: e.currentTarget.checked,
              })
            }
          />
          <span>Normalize outputs via PostToolUse updatedToolOutput</span>
        </label>
      ) : null}

      <p className="flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
        <ArrowRight className="h-3 w-3" aria-hidden="true" />
        Precedence and exit-code outcomes recompute deterministically.
      </p>
    </section>
  );
}
