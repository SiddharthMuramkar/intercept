"use client";

import { ArrowRight, Brain, RotateCcw, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { MasteryBand } from "@/core/memory/mastery-band";
import type {
  LearnerMemoryOverview,
  MemoryConceptView,
  MemoryMisconceptionView,
} from "@/lib/memory/memory-view-service";

interface MemoryViewProps {
  readonly initialOverview: LearnerMemoryOverview;
}

const BAND_LABELS: Readonly<Record<MasteryBand, string>> = {
  unseen: "Unseen",
  fragile: "Fragile",
  developing: "Developing",
  solid: "Solid",
  exam_ready: "Exam Ready",
};

const BAND_COLORS: Readonly<Record<MasteryBand, string>> = {
  unseen: "bg-[var(--bg-terminal)]",
  fragile: "bg-[var(--status-coral)]",
  developing: "bg-[var(--accent-sand-dim)]",
  solid: "bg-[var(--status-cobalt)]",
  exam_ready: "bg-[var(--status-emerald)]",
};

function EvidenceBadge({ source }: { readonly source: MemoryMisconceptionView["evidenceSource"] }) {
  if (source === "assessment") {
    return (
      <span
        data-testid="evidence-badge-assessment"
        className="font-metrics inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--status-emerald)]/40 bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-[var(--status-emerald)]"
      >
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        <span>assessment · verified</span>
      </span>
    );
  }
  return (
    <span
      data-testid="evidence-badge-tutor-chat"
      className="font-metrics inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--status-cobalt)]/40 bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-[var(--status-cobalt)]"
    >
      <Sparkles className="h-3 w-3" aria-hidden="true" />
      <span>tutor_chat · inferred</span>
    </span>
  );
}

function StatusBadge({ status }: { readonly status: MemoryMisconceptionView["status"] }) {
  const tone =
    status === "regressed"
      ? "text-[var(--status-coral)] border-[var(--status-coral)]/40"
      : status === "remediated"
        ? "text-[var(--status-emerald)] border-[var(--status-emerald)]/40"
        : status === "dismissed_by_learner"
          ? "text-[var(--ink-muted)] border-[var(--border-default)]"
          : "text-[var(--accent-sand)] border-[var(--accent-sand-dim)]/50";
  return (
    <span
      className={`font-metrics inline-flex items-center rounded-[var(--radius-sm)] border bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] ${tone}`}
    >
      {status}
    </span>
  );
}

export function MemoryView({ initialOverview }: MemoryViewProps) {
  const [overview, setOverview] = useState<LearnerMemoryOverview>(initialOverview);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshOverview = async () => {
    const res = await fetch("/api/memory", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Could not refresh Learner Memory.");
    }
    const next = (await res.json()) as LearnerMemoryOverview;
    setOverview(next);
  };

  const runAction = async (key: string, endpoint: string) => {
    setError(null);
    setBusyKey(key);
    try {
      const res = await fetch(endpoint, { method: "POST", cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        throw new Error(body?.message ?? "Action failed.");
      }
      await refreshOverview();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update Learner Memory.");
    } finally {
      setBusyKey(null);
    }
  };

  const assessmentCount = overview.misconceptions.filter(
    (m) => m.evidenceSource === "assessment",
  ).length;
  const inferredCount = overview.misconceptions.filter(
    (m) => m.evidenceSource === "tutor_chat",
  ).length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6" data-testid="memory-view">
      {/* Header */}
      <header className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <p className="font-metrics inline-flex items-center gap-2 text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
          <Brain className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Transparent 4-Layer Learner Memory · Strictly RLS-Isolated</span>
        </p>
        <h1 className="font-display text-[32px] leading-[1.08] text-[var(--ink-primary)] sm:text-[38px]">
          Learner Memory
        </h1>
        <p className="max-w-[66ch] text-sm leading-[1.6] text-[var(--ink-secondary)]">
          Inspect your per-Exam Domain Practice Mastery Bands, Concepts due for spaced review, and
          tracked Misconceptions. Entries verified in graded{" "}
          <strong className="text-[var(--ink-primary)]">assessment</strong> attempts stay strictly
          separate from asynchronous{" "}
          <strong className="text-[var(--ink-primary)]">tutor_chat</strong> inferences—Tutor
          Sessions never auto-clear verified flags and never overwrite your{" "}
          <code className="font-mono text-xs text-[var(--accent-sand)]">dismissed_by_learner</code>{" "}
          decisions.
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

      {/* Per-Exam Domain Mastery Bands */}
      <section aria-labelledby="domain-mastery-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="domain-mastery-heading"
            className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
          >
            Practice Mastery Bands by Exam Domain
          </h2>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            Separate from Strict Mock Exam Simulated Readiness
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" data-testid="domain-mastery-grid">
          {overview.domains.map((domain) => {
            const total = Math.max(1, domain.totalConcepts);
            return (
              <article
                key={domain.examDomain}
                data-testid={`domain-card-${domain.examDomain}`}
                className="flex flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                      {domain.examDomain} · {domain.weightPercent}% weight
                    </span>
                    <span className="font-metrics text-xs text-[var(--ink-muted)]">
                      {domain.dueConcepts} due
                    </span>
                  </div>
                  <h3 className="text-[15px] font-medium text-[var(--ink-primary)]">
                    {domain.name}
                  </h3>
                  <p className="font-metrics text-xs text-[var(--ink-muted)]">
                    {domain.reviewedConcepts} / {domain.totalConcepts} Concepts reviewed
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div
                    role="img"
                    aria-label={`${domain.name} mastery band distribution`}
                    className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--bg-terminal)]"
                  >
                    {(["exam_ready", "solid", "developing", "fragile", "unseen"] as const).map(
                      (band) => {
                        const count = domain.bands[band];
                        if (count === 0) return null;
                        return (
                          <div
                            key={band}
                            title={`${BAND_LABELS[band]}: ${count}`}
                            className={`h-full ${BAND_COLORS[band]}`}
                            style={{ width: `${(count / total) * 100}%` }}
                          />
                        );
                      },
                    )}
                  </div>
                  <dl className="flex flex-wrap gap-x-3 gap-y-1 font-metrics text-[11px] text-[var(--ink-secondary)]">
                    {(["exam_ready", "solid", "developing", "fragile", "unseen"] as const).map(
                      (band) => (
                        <div key={band} className="inline-flex items-center gap-1">
                          <dt className="text-[var(--ink-muted)]">{BAND_LABELS[band]}</dt>
                          <dd className="text-[var(--ink-primary)]">{domain.bands[band]}</dd>
                        </div>
                      ),
                    )}
                  </dl>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Due Concepts */}
      <section aria-labelledby="due-concepts-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="due-concepts-heading"
            className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
          >
            Due Concepts ({overview.dueConcepts.length})
          </h2>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            FSRS-7 retention threshold: 85%
          </span>
        </div>

        {overview.dueConcepts.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--ink-secondary)]">
            No Concepts are currently due for spaced review. Complete Lesson Tests or Scenario
            Drills to build your retention schedule.
          </div>
        ) : (
          <ul
            className="divide-y divide-[var(--border-subtle)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            data-testid="due-concepts-list"
          >
            {overview.dueConcepts.map((concept: MemoryConceptView) => (
              <li
                key={concept.conceptId}
                data-testid={`due-concept-${concept.conceptId}`}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                      {concept.examDomain}
                    </span>
                    <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-[var(--ink-secondary)]">
                      {BAND_LABELS[concept.band]}
                    </span>
                    <span className="font-metrics text-xs text-[var(--ink-muted)]">
                      {Math.round(concept.retrievability * 100)}% retention ·{" "}
                      {Math.round(concept.accuracyEma * 100)}% EMA · {concept.reps} reps
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{concept.title}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={
                      concept.parentLessonId
                        ? `/learn/${concept.parentLessonId}#lesson-widget`
                        : `/drills?domain=${concept.examDomain}&mode=quick_5`
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--accent-sand)] hover:border-[var(--accent-sand)]"
                  >
                    <span>{concept.parentLessonId ? "Open Widget" : "Drill Domain"}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    data-testid={`reset-concept-${concept.conceptId}`}
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runAction(
                        `concept:${concept.conceptId}`,
                        `/api/memory/concepts/${encodeURIComponent(concept.conceptId)}/reset`,
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-xs text-[var(--ink-secondary)] hover:border-[var(--status-coral)] hover:text-[var(--ink-primary)] disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Schedule</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Misconceptions — Distinguished by Evidence Source */}
      <section aria-labelledby="misconceptions-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id="misconceptions-heading"
            className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
          >
            Misconceptions
          </h2>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            {assessmentCount} assessment-verified · {inferredCount} tutor_chat inferred
          </span>
        </div>

        {overview.misconceptions.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--ink-secondary)]">
            No Misconceptions recorded yet.
          </div>
        ) : (
          <ul className="space-y-3" data-testid="misconceptions-list">
            {overview.misconceptions.map((item) => (
              <li
                key={item.code}
                data-testid={`misconception-row-${item.code}`}
                data-evidence-source={item.evidenceSource}
                data-status={item.status}
                className="flex flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-2 max-w-[68ch]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-metrics text-xs font-medium text-[var(--accent-sand)]">
                      {item.code}
                    </span>
                    <EvidenceBadge source={item.evidenceSource} />
                    <StatusBadge status={item.status} />
                    <span className="font-metrics text-xs text-[var(--ink-muted)]">
                      {item.examDomain} · {item.observationCount} observed
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[var(--ink-primary)]">{item.title}</p>
                  <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">
                    {item.remediationHint}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {item.status !== "dismissed_by_learner" ? (
                    <button
                      type="button"
                      data-testid={`dismiss-misconception-${item.code}`}
                      disabled={busyKey !== null}
                      onClick={() =>
                        void runAction(
                          `dismiss:${item.code}`,
                          `/api/memory/misconceptions/${encodeURIComponent(item.code)}/dismiss`,
                        )
                      }
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--ink-secondary)] hover:border-[var(--accent-sand-dim)] hover:text-[var(--ink-primary)] disabled:opacity-45"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dismiss</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    data-testid={`reset-misconception-${item.code}`}
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runAction(
                        `reset:${item.code}`,
                        `/api/memory/misconceptions/${encodeURIComponent(item.code)}/reset`,
                      )
                    }
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3 text-xs text-[var(--accent-sand)] hover:border-[var(--accent-sand)] disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Extracted Tutor Session Summaries */}
      <section aria-labelledby="summaries-heading" className="space-y-4">
        <h2
          id="summaries-heading"
          className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
        >
          Recent Tutor Session Summaries
        </h2>

        {overview.recentSummaries.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--ink-secondary)]">
            Session summaries appear automatically after a Tutor Session closes, switches Lessons,
            or sits idle for 10 minutes.
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2" data-testid="session-summaries-list">
            {overview.recentSummaries.map((summary) => (
              <li
                key={summary.tutorSessionId}
                className="space-y-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                    {summary.scopeType}
                    {summary.lessonId ? ` · ${summary.lessonId}` : ""}
                  </span>
                  {summary.compactedRetry ? (
                    <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
                      compacted retry
                    </span>
                  ) : null}
                </div>
                <p className="text-sm leading-[1.55] text-[var(--ink-primary)]">
                  {summary.summaryText}
                </p>
                {summary.recommendedNext ? (
                  <p className="text-xs text-[var(--status-cobalt)]">
                    Next: {summary.recommendedNext}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
