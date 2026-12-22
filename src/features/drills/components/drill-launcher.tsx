"use client";

import { ArrowRight, Clock, ShieldCheck, Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  DRILL_MODES,
  type DrillExamDomainId,
  type DrillExamScenarioId,
  type DrillMode,
} from "@/core/drills/selection";
import type { DrillLauncherMetaView } from "@/lib/drills/views";

export interface ScenarioDisplayMeta {
  readonly id: DrillExamScenarioId;
  readonly number: number;
  readonly name: string;
  readonly zeroOfficialSamples: boolean;
}

export interface DomainDisplayMeta {
  readonly id: DrillExamDomainId;
  readonly name: string;
  readonly weightPercent: number;
}

type FocusKind = "all" | "scenario" | "domain";

interface DrillLauncherProps {
  readonly meta: DrillLauncherMetaView;
  readonly scenarios: readonly ScenarioDisplayMeta[];
  readonly domains: readonly DomainDisplayMeta[];
  readonly initialScenario?: DrillExamScenarioId | null;
  readonly initialDomain?: DrillExamDomainId | null;
  readonly initialMode?: DrillMode | null;
}

export function DrillLauncher({
  meta,
  scenarios,
  domains,
  initialScenario = null,
  initialDomain = null,
  initialMode = null,
}: DrillLauncherProps) {
  const router = useRouter();
  const [mode, setMode] = useState<DrillMode>(initialMode ?? "quick_5");
  const [paceTimerEnabled, setPaceTimerEnabled] = useState(false);
  const [focusKind, setFocusKind] = useState<FocusKind>(
    initialScenario ? "scenario" : initialDomain ? "domain" : "all",
  );
  const [selectedScenario, setSelectedScenario] = useState<DrillExamScenarioId>(
    initialScenario ?? "S4",
  );
  const [selectedDomain, setSelectedDomain] = useState<DrillExamDomainId>(
    initialDomain ?? meta.weakDomains[0]?.examDomain ?? "D1",
  );
  const [launching, setLaunching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const availableForSelection = useMemo(() => {
    if (focusKind === "scenario") {
      return meta.available.byScenario[selectedScenario];
    }
    if (focusKind === "domain") {
      return meta.available.byDomain[selectedDomain];
    }
    return meta.available.total;
  }, [focusKind, meta.available, selectedDomain, selectedScenario]);

  const targetCount = DRILL_MODES[mode].targetCount;
  const domainStrengthById = useMemo(
    () => new Map(meta.weakDomains.map((d) => [d.examDomain, d] as const)),
    [meta.weakDomains],
  );
  const orderedDomains = useMemo(() => {
    const domainMetaById = new Map(domains.map((d) => [d.id, d] as const));
    return meta.weakDomains
      .map((summary) => domainMetaById.get(summary.examDomain))
      .filter((d): d is DomainDisplayMeta => d !== undefined);
  }, [domains, meta.weakDomains]);

  const launch = async () => {
    setError(null);
    setLaunching(true);
    try {
      const response = await fetch("/api/drills", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          mode,
          filterScenario: focusKind === "scenario" ? selectedScenario : null,
          filterDomain: focusKind === "domain" ? selectedDomain : null,
          paceTimerEnabled: mode === "full_15" ? paceTimerEnabled : false,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        drillId?: string;
        message?: string;
      } | null;
      if (!response.ok || !payload?.drillId) {
        throw new Error(payload?.message ?? "Could not start Scenario Drill.");
      }
      router.push(`/drills/${payload.drillId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start Scenario Drill.");
      setLaunching(false);
    }
  };

  const canLaunch = availableForSelection > 0 && !launching;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6" data-testid="drill-launcher">
      <header className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
          Isolated Practice Pool · Immediate Rationale &amp; Tutor Debrief
        </p>
        <h1 className="font-display text-[32px] leading-[1.1] text-[var(--ink-primary)] sm:text-[38px]">
          Scenario Drills
        </h1>
        <p className="max-w-[65ch] text-sm leading-[1.6] text-[var(--ink-secondary)]">
          Run targeted 5-item Quick Reviews (~10 min) or 15-item Full Scenario Drills focused on a
          specific Exam Scenario—including Scenarios 4 and 6—or a weak Exam Domain. Every item is
          graded server-side with full A–D distractor rationales and unlocked post-answer Tutor
          coaching.
        </p>
        <p
          data-testid="pool-isolation-notice"
          className="inline-flex items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-3 py-1.5 text-xs text-[var(--ink-secondary)]"
        >
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[var(--status-emerald)]" />
          <span>
            Draws exclusively from the dedicated Scenario Drill pool ({meta.available.total}{" "}
            verified items available) — never touches Strict Mock Exam or Lesson Test pools.
          </span>
        </p>
      </header>

      {error ? (
        <p
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          {error}
        </p>
      ) : null}

      <section aria-labelledby="drill-mode-heading" className="space-y-3">
        <h2
          id="drill-mode-heading"
          className="font-display text-[24px] leading-[1.15] text-[var(--ink-primary)]"
        >
          1. Choose Drill Length
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {(["quick_5", "full_15"] as const).map((entry) => {
            const spec = DRILL_MODES[entry];
            const active = mode === entry;
            return (
              <button
                key={entry}
                type="button"
                data-testid={`drill-mode-${entry}`}
                aria-pressed={active}
                onClick={() => {
                  setMode(entry);
                  if (entry === "quick_5") {
                    setPaceTimerEnabled(false);
                  }
                }}
                className={`space-y-2 rounded-[var(--radius-lg)] border p-5 text-left transition-colors ${
                  active
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-default)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-[22px] text-[var(--ink-primary)]">
                    {spec.label}
                  </span>
                  <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-xs text-[var(--accent-sand)]">
                    {spec.targetCount} items
                  </span>
                </div>
                <p className="text-sm text-[var(--ink-secondary)]">
                  {entry === "quick_5"
                    ? "Fast ~10 minute focus check with immediate per-item grading and Tutor coaching."
                    : "Deep ~30 minute scenario session with optional non-blocking 30-minute pace timer."}
                </p>
              </button>
            );
          })}
        </div>

        {mode === "full_15" ? (
          <label className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--ink-secondary)]">
            <input
              type="checkbox"
              data-testid="pace-timer-toggle"
              checked={paceTimerEnabled}
              onChange={(event) => setPaceTimerEnabled(event.target.checked)}
            />
            <Clock className="h-4 w-4 shrink-0 text-[var(--accent-sand-dim)]" aria-hidden="true" />
            <span>
              Enable optional{" "}
              <strong className="text-[var(--ink-primary)]">30-minute pace timer</strong> (advisory
              only — never auto-submits or locks your drill)
            </span>
          </label>
        ) : null}
      </section>

      <section aria-labelledby="drill-focus-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="drill-focus-heading"
            className="font-display text-[24px] leading-[1.15] text-[var(--ink-primary)]"
          >
            2. Target Focus
          </h2>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Target filter mode</legend>
            {(
              [
                { id: "all", label: "All Drill Items" },
                { id: "scenario", label: "Exam Scenario" },
                { id: "domain", label: "Weak Exam Domain" },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                data-testid={`focus-kind-${option.id}`}
                aria-pressed={focusKind === option.id}
                onClick={() => setFocusKind(option.id)}
                className={`min-h-[36px] rounded-[var(--radius-md)] border px-3 text-xs font-medium transition-colors ${
                  focusKind === option.id
                    ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)] text-[var(--accent-sand)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--ink-secondary)]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </fieldset>
        </div>

        {focusKind === "scenario" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((scenario) => {
              const count = meta.available.byScenario[scenario.id];
              const active = selectedScenario === scenario.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  data-testid={`scenario-filter-${scenario.id}`}
                  data-available-count={count}
                  aria-pressed={active}
                  onClick={() => setSelectedScenario(scenario.id)}
                  className={`space-y-1.5 rounded-[var(--radius-md)] border p-4 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                      {scenario.id} · Scenario {scenario.number}
                    </span>
                    <span className="font-metrics text-xs text-[var(--ink-muted)]">
                      {count} items
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{scenario.name}</p>
                  {scenario.zeroOfficialSamples ? (
                    <span className="font-metrics inline-block rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--status-teal)]">
                      0 official samples · priority gap
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}

        {focusKind === "domain" ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {orderedDomains.map((domain) => {
              const count = meta.available.byDomain[domain.id];
              const strength = domainStrengthById.get(domain.id);
              const active = selectedDomain === domain.id;
              const accuracyLabel =
                strength?.averageAccuracy !== null && strength?.averageAccuracy !== undefined
                  ? `${Math.round(strength.averageAccuracy * 100)}% avg accuracy (${strength.reviewedConcepts} Concepts)`
                  : "Not yet reviewed";
              return (
                <button
                  key={domain.id}
                  type="button"
                  data-testid={`domain-filter-${domain.id}`}
                  data-available-count={count}
                  aria-pressed={active}
                  onClick={() => setSelectedDomain(domain.id)}
                  className={`space-y-1.5 rounded-[var(--radius-md)] border p-4 text-left transition-colors ${
                    active
                      ? "border-[var(--accent-sand)] bg-[var(--bg-elevated)]"
                      : "border-[var(--border-default)] bg-[var(--bg-surface)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                      {domain.id} · {domain.weightPercent}% weight
                    </span>
                    <span className="font-metrics text-xs text-[var(--ink-muted)]">
                      {count} items
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{domain.name}</p>
                  <p className="font-metrics text-[11px] text-[var(--ink-secondary)]">
                    {accuracyLabel}
                  </p>
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--ink-primary)]">
              Ready: {DRILL_MODES[mode].label} ({Math.min(availableForSelection, targetCount)} of{" "}
              {targetCount} items)
            </p>
            {availableForSelection === 0 ? (
              <p className="text-xs text-[var(--status-coral)]">
                No verified Scenario Drill items match this filter yet. Choose another scenario,
                domain, or All Drill Items.
              </p>
            ) : availableForSelection < targetCount ? (
              <p data-testid="partial-pool-note" className="text-xs text-[var(--ink-muted)]">
                {availableForSelection} verified Scenario Drill items match this filter right now;
                this session launches strictly from those items without touching Mock or Test pools.
              </p>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Unseen items and weaker Concepts are prioritized automatically.
              </p>
            )}
          </div>
          <button
            type="button"
            data-testid="launch-drill"
            disabled={!canLaunch}
            onClick={launch}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-5 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-45"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
            <span>{launching ? "Starting…" : "Start Scenario Drill"}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {meta.recentDrills.length > 0 ? (
        <section aria-labelledby="recent-drills-heading" className="space-y-3">
          <h2
            id="recent-drills-heading"
            className="font-display text-[22px] leading-[1.15] text-[var(--ink-primary)]"
          >
            Recent Scenario Drills
          </h2>
          <ul className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {meta.recentDrills.map((drill) => {
              const label = drill.filterScenario
                ? `Scenario ${drill.filterScenario}`
                : drill.filterDomain
                  ? `Domain ${drill.filterDomain}`
                  : "All Scenarios";
              return (
                <li
                  key={drill.drillId}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <div className="space-y-0.5">
                    <p className="text-[var(--ink-primary)]">
                      {DRILL_MODES[drill.mode].label} · {label}
                    </p>
                    <p className="font-metrics text-xs text-[var(--ink-muted)]">
                      {drill.answeredCount}/{drill.itemCount} answered · {drill.correctCount}{" "}
                      correct · {drill.status === "completed" ? "Completed" : "In progress"}
                      {drill.paceTimerSeconds ? " · 30m pace timer" : ""}
                    </p>
                  </div>
                  <Link
                    href={`/drills/${drill.drillId}`}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] px-3 text-xs font-medium text-[var(--accent-sand)] hover:border-[var(--accent-sand)]"
                  >
                    {drill.status === "completed" ? "Review" : "Resume"}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
