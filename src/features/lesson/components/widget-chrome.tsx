"use client";

import { CheckCircle2, ChevronsRight, CircleAlert, RotateCcw, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useLessonStore } from "@/features/lesson/context";
import type { BreakFixGoalSpec } from "@/widgets/contract";
import type { WidgetPresetMeta } from "@/widgets/registry";

export const BUTTON_BASE =
  "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[var(--radius-md)] border px-3 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50";
export const BUTTON_QUIET = `${BUTTON_BASE} border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--ink-secondary)] hover:border-[var(--accent-sand-dim)] hover:text-[var(--ink-primary)]`;
export const BUTTON_PRIMARY = `${BUTTON_BASE} border-[var(--accent-sand)] bg-[var(--accent-sand)] text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)]`;

/** Mandatory Reset / Load Broken State / Load Reference Fix presets (ADR-0001). */
export function PresetBar({ presets }: { presets: readonly WidgetPresetMeta[] }) {
  const dispatch = useLessonStore((s) => s.dispatch);
  const activePreset = useLessonStore(
    (s) => (s.runtime.widget as unknown as { activePreset: string | null }).activePreset,
  );
  return (
    <fieldset className="m-0 flex min-w-0 flex-wrap gap-2 border-0 p-0" aria-label="Widget presets">
      {presets.map((preset) => (
        <button
          key={preset.id}
          type="button"
          data-testid={`preset-${preset.id}`}
          aria-pressed={activePreset === preset.id}
          title={preset.description}
          onClick={() => dispatch({ type: "loadPreset", presetId: preset.id })}
          className={`${BUTTON_QUIET} ${
            activePreset === preset.id
              ? "!border-[var(--accent-sand-dim)] !text-[var(--accent-sand)]"
              : ""
          }`}
        >
          {preset.id === "reset" ? <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> : null}
          {preset.label}
        </button>
      ))}
    </fieldset>
  );
}

/** Deterministic, ungraded Break/Fix challenge with live per-check status and Skip to Test. */
export function BreakFixPanel({
  goalSpec,
  skipToTestHref,
}: {
  goalSpec: BreakFixGoalSpec;
  skipToTestHref: string;
}) {
  const goal = useLessonStore((s) => s.goal);
  const failing = new Set(goal.diagnostics.map((d) => d.split(":")[0]));
  return (
    <section
      aria-labelledby="breakfix-heading"
      data-testid="breakfix-panel"
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
            Break/Fix · ungraded
          </p>
          <h3 id="breakfix-heading" className="text-sm font-medium text-[var(--ink-primary)]">
            {goalSpec.title}
          </h3>
        </div>
        <span
          data-testid="breakfix-status"
          data-passed={goal.passed}
          className={`font-metrics inline-flex items-center gap-1.5 rounded-[var(--radius-sm)] border px-2 py-1 text-xs ${
            goal.passed
              ? "border-[var(--status-emerald)]/50 text-[var(--status-emerald)]"
              : "border-[var(--status-amber)]/50 text-[var(--status-amber)]"
          }`}
        >
          {goal.passed ? (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {goal.passed
            ? "Break/Fix checks passed"
            : `${goal.diagnostics.length} of ${goalSpec.checks.length} checks failing`}
        </span>
      </div>
      <p className="text-[13px] leading-[1.55] text-[var(--ink-secondary)]">{goalSpec.prompt}</p>
      <ul className="space-y-1.5" aria-label="Break/Fix checks">
        {goalSpec.checks.map((check) => {
          const isFailing = failing.has(check.code);
          return (
            <li
              key={check.code}
              data-testid={`check-${check.code}`}
              data-passing={!isFailing}
              className="flex items-start gap-2 text-xs leading-[1.5] text-[var(--ink-secondary)]"
            >
              {isFailing ? (
                <CircleAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-amber)]"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--status-emerald)]"
                  aria-hidden="true"
                />
              )}
              <span>
                <span className="sr-only">{isFailing ? "Failing: " : "Passing: "}</span>
                {check.description}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href={skipToTestHref}
          data-testid="skip-to-test"
          className={BUTTON_QUIET}
          title="Skip the hands-on challenge and go straight to the Test"
        >
          Skip to Test
          <ChevronsRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
        <span className="text-[11px] text-[var(--ink-muted)]">
          Optional. Nothing here is graded or saved.
        </span>
      </div>
    </section>
  );
}
