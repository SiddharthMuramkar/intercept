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
import { engine, resolveSkillCollision } from "./engine";
import {
  BLAST_RADII,
  type CascadeSettingField,
  type CascadeSettings,
  type ClaudeConfigCascadeConfig,
  type ClaudeConfigCascadeState,
  COLLISION_SOURCES,
  ENFORCEMENT_LAYERS,
  EXECUTION_MODES,
  IMPORT_EXPECTATIONS,
  RULE_PLACEMENTS,
  RULE_TRIGGER_TOOLS,
  SETTINGS_FILE_TARGETS,
  SHARED_RULE_LOCATIONS,
  SKILL_CONTEXT_MODES,
  SKILL_LOCATIONS,
  TASK_COMPLEXITIES,
} from "./schema";

const PLAYBACK_INTERVAL_MS = 1400;

const FIELD_META: Partial<
  Record<CascadeSettingField, { label: string; options?: readonly string[]; isBoolean?: boolean }>
> = {
  sharedRuleLocation: { label: "Shared Rules Location", options: SHARED_RULE_LOCATIONS },
  prohibitionLayer: { label: "Hard Prohibition Layer", options: ENFORCEMENT_LAYERS },
  mustRunLayer: { label: "Must-Run Action Layer", options: ENFORCEMENT_LAYERS },
  importExpectation: { label: "@import Loading Model", options: IMPORT_EXPECTATIONS },
  settingsFileTarget: { label: "Settings File Target", options: SETTINGS_FILE_TARGETS },
  workspaceTrusted: { label: "Workspace Trusted", isBoolean: true },
  broadDenyPresent: { label: "Broad Deny Rule", isBoolean: true },
  narrowAllowPresent: { label: "Narrow Allow Rule", isBoolean: true },
  skillLocation: { label: "Command / Skill Location", options: SKILL_LOCATIONS },
  commandCollisionSource: { label: "Collision Source", options: COLLISION_SOURCES },
  skillContextMode: { label: "SKILL.md context:", options: SKILL_CONTEXT_MODES },
  skillUserInvocable: { label: "user-invocable", isBoolean: true },
  skillDisableModelInvocation: { label: "disable-model-invocation", isBoolean: true },
  skillUploadStrictSpec: { label: "Strict 6-Key Spec Upload", isBoolean: true },
  ruleFrontmatterValid: { label: "YAML paths: Valid", isBoolean: true },
  rulePlacement: { label: "Rule Placement", options: RULE_PLACEMENTS },
  ruleTriggerTool: { label: "File Access Tool", options: RULE_TRIGGER_TOOLS },
  afterCompactAwareness: { label: "Post-/compact Reload Handled", isBoolean: true },
  taskComplexity: { label: "Task Scope", options: TASK_COMPLEXITIES },
  executionMode: { label: "Permission / Execution Mode", options: EXECUTION_MODES },
  exploreSubagentAttached: { label: "Explore Subagent Isolated", isBoolean: true },
  hasClearReproTrace: { label: "Clear Repro Trace", isBoolean: true },
  blastRadius: { label: "Blast Radius", options: BLAST_RADII },
};

function parseFocusedLines(
  id: string | undefined,
): { fileId: string; start: number; end: number } | null {
  if (!id) return null;
  const match = /^(.*):(\d+)-(\d+)$/.exec(id);
  if (!match) return null;
  return { fileId: match[1] ?? "", start: Number(match[2]), end: Number(match[3]) };
}

export function ClaudeConfigCascadeView(props: WidgetViewProps) {
  const config = props.config as ClaudeConfigCascadeConfig;
  const state = useWidgetState<ClaudeConfigCascadeState>();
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
  const evaluatedRules = useMemo(() => engine.evaluateRules(state, config), [state, config]);
  const skillCollision = useMemo(
    () =>
      resolveSkillCollision({
        enterprise: state.settings.commandCollisionSource === "enterprise",
        personal:
          state.settings.commandCollisionSource === "personal" ||
          state.settings.skillLocation === "personal_skill",
        project:
          state.settings.commandCollisionSource === "skill" ||
          state.settings.skillLocation === "project_skill",
        legacyCommand:
          state.settings.commandCollisionSource === "legacy_command" ||
          state.settings.skillLocation === "project_command",
      }),
    [state.settings.commandCollisionSource, state.settings.skillLocation],
  );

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
        <ol className="space-y-2" aria-label="Configuration cascade steps">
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
            Claude Config Cascade · {config.scenarioMode}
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong className="text-sm font-medium">{consequence.headline}</strong>
          <span className="font-metrics text-[11px] uppercase tracking-[0.06em]">
            perm:{consequence.effectivePermission}
          </span>
        </div>
        <p className="mt-1 text-xs leading-[1.55] text-[var(--ink-secondary)]">
          {consequence.detail}
        </p>
      </section>

      <section aria-label="Configuration precedence tiers" data-testid="config-cascade-tiers">
        <p className="font-metrics mb-2 text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          Cascade Layers (highest to lowest)
        </p>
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
                    #{idx + 1} · {node.tier}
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

      {config.scenarioMode === "commands-and-skills" ? (
        <section
          data-testid="skill-collision-panel"
          className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        >
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
            Name Collision Resolution
          </p>
          <p className="mt-1 text-xs text-[var(--ink-primary)]">
            Winner: <strong>{skillCollision.winner}</strong> — {skillCollision.reason}
          </p>
          {config.skills.length > 0 ? (
            <ul className="mt-2 space-y-1 text-[11px] text-[var(--ink-secondary)]">
              {config.skills.map((sk) => (
                <li key={`${sk.scope}-${sk.kind}-${sk.name}`}>
                  <span className="font-metrics text-[var(--accent-sand-dim)]">
                    [{sk.scope} · {sk.kind}]
                  </span>{" "}
                  /{sk.name} — {sk.frontmatterNote}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {config.scenarioMode === "path-scoped-rules" && evaluatedRules.length > 0 ? (
        <section
          data-testid="rules-glob-matrix"
          className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
        >
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
            .claude/rules/ Glob Match Matrix
          </p>
          <div className="mt-2 space-y-2">
            {evaluatedRules.map((rule) => (
              <div
                key={rule.ruleId}
                className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <code className="font-metrics text-[var(--ink-primary)]">{rule.filename}</code>
                  <span
                    className={`font-metrics text-[10px] uppercase ${
                      rule.loadedUnconditionally
                        ? "text-[var(--status-coral)]"
                        : "text-[var(--status-emerald)]"
                    }`}
                  >
                    {rule.loadedUnconditionally ? "unconditional load" : "conditional"}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                  paths: {rule.paths.join(", ")}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                  Matched ({rule.matchedFiles.length}):{" "}
                  {rule.matchedFiles.length > 0 ? rule.matchedFiles.join(", ") : "none"}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section
        aria-label="Interactive configuration controls"
        className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 sm:grid-cols-2"
      >
        {config.activeSettingFields.map((field) => {
          const meta = FIELD_META[field];
          if (!meta) return null;
          const value = state.settings[field];
          if (meta.isBoolean) {
            return (
              <label
                key={field}
                className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs text-[var(--ink-secondary)]"
              >
                <span>{meta.label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(value)}
                  onChange={(e) =>
                    dispatch({
                      type: "setSetting",
                      field,
                      value: e.currentTarget.checked as CascadeSettings[typeof field],
                    })
                  }
                  className="accent-[var(--accent-sand)]"
                />
              </label>
            );
          }
          return (
            <label key={field} className="block space-y-1 text-xs text-[var(--ink-secondary)]">
              <span className="font-metrics text-[10px] uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                {meta.label}
              </span>
              <select
                value={String(value)}
                onChange={(e) =>
                  dispatch({
                    type: "setSetting",
                    field,
                    value: e.currentTarget.value as CascadeSettings[typeof field],
                  })
                }
                className="w-full rounded border border-[var(--border-interactive)] bg-[var(--bg-elevated)] px-2 py-1.5 text-xs text-[var(--ink-primary)]"
              >
                {(meta.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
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
