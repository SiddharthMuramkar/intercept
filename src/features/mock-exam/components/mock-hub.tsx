"use client";

import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { MockExamOverviewView } from "@/lib/mock-exam/views";

const LazyMockTrendChart = dynamic(
  () => import("./mock-report-charts").then((mod) => mod.MockTrendChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[190px] w-full animate-pulse rounded-[var(--radius-md)] bg-[var(--bg-terminal)]" />
    ),
  },
);

const STALE_REASON_COPY: Record<string, string> = {
  older_than_14_days: "Latest Strict Mock Exam is more than 14 days old.",
  retention_below_0_80: "Weighted FSRS-7 retention R(t) dropped below 0.80.",
  blueprint_superseded: "Latest Strict Mock Exam was taken under an older Exam Blueprint version.",
};

export function MockHub({ initialOverview }: { readonly initialOverview: MockExamOverviewView }) {
  const router = useRouter();
  const [overview] = useState(initialOverview);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRepeatOpen, setConfirmRepeatOpen] = useState(false);

  const { readiness } = overview;

  async function startSitting(confirmRepeatPractice: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/mocks/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ confirmRepeatPractice }),
      });
      const payload = (await res.json().catch(() => null)) as {
        sessionId?: string;
        error?: string;
        message?: string;
      } | null;

      if (res.status === 409 && payload?.error === "repeat_confirmation_required") {
        setConfirmRepeatOpen(true);
        setBusy(false);
        return;
      }
      if (!res.ok || !payload?.sessionId) {
        setError(payload?.message ?? "Could not start Mock Exam.");
        setBusy(false);
        return;
      }
      router.push(`/mocks/${payload.sessionId}`);
    } catch {
      setError("Network error while starting Mock Exam.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10" data-testid="mock-hub">
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-3 max-w-[62ch]">
            <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              Exam Blueprint v{overview.blueprintVersion} · Stratified 20 + 20 + 10 + 10
            </p>
            <h1 className="font-display text-[32px] sm:text-[40px] leading-[1.08] text-[var(--ink-primary)]">
              Mock Exams &amp; Simulated Readiness
            </h1>
            <p className="text-sm sm:text-[15px] leading-[1.6] text-[var(--ink-secondary)]">
              60 completely unseen single-select scenario Assessment Items in exact CCAR-F v1.2
              domain proportions (16 D1 / 11 D2 / 12 D3 / 12 D4 / 9 D5), delivered on demand under a
              non-pausable 120-minute server-authoritative timer with the Tutor locked until
              submission.
            </p>
          </div>

          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            {overview.activeSession ? (
              <Link
                href={`/mocks/${overview.activeSession.sessionId}`}
                data-testid="resume-mock-button"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-5 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)]"
              >
                <Clock className="h-4 w-4" aria-hidden="true" />
                <span>
                  Resume {overview.activeSession.mode === "strict" ? "Strict Mock" : "Repeat Mock"}{" "}
                  ({overview.activeSession.answeredCount}/{overview.activeSession.itemCount})
                </span>
              </Link>
            ) : overview.insufficientBank ? (
              <div
                data-testid="mock-bank-unavailable"
                className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-4 py-3 text-xs text-[var(--ink-secondary)]"
              >
                Strict Mock Exam bank is not populated yet ({overview.totalMockItems} /{" "}
                {overview.itemCount} items).
              </div>
            ) : overview.canStartStrict ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startSitting(false)}
                data-testid="start-strict-mock-button"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-5 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] disabled:opacity-60"
              >
                <span>{busy ? "Assembling…" : "Start Strict Mock Exam"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmRepeatOpen(true)}
                data-testid="open-repeat-mock-confirm"
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-[var(--radius-md)] border border-[var(--status-amber)] bg-[var(--bg-elevated)] px-5 text-sm font-medium text-[var(--status-amber)] hover:bg-[var(--bg-surface)] disabled:opacity-60"
              >
                <span>Start Repeat Practice Mock</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            <span className="font-metrics text-xs text-[var(--ink-muted)]">
              Fresh unseen stock: {overview.unseenMockItems} / {overview.totalMockItems}
            </span>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-[var(--radius-md)] border border-[var(--status-coral)] bg-[var(--bg-terminal)] px-3 py-2 text-sm text-[var(--ink-primary)]"
          >
            {error}
          </p>
        ) : null}

        {confirmRepeatOpen ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="repeat-confirm-heading"
            data-testid="repeat-confirm-dialog"
            className="mt-5 rounded-[var(--radius-md)] border border-[var(--status-amber)] bg-[var(--bg-terminal)] p-5 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--status-amber)]"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <h2
                  id="repeat-confirm-heading"
                  className="text-sm font-medium text-[var(--ink-primary)]"
                >
                  Confirm Repeat Practice Mock
                </h2>
                <p className="text-sm leading-[1.55] text-[var(--ink-secondary)]">
                  Fresh unseen Mock Exam stock is exhausted ({overview.unseenMockItems} unseen left
                  out of {overview.totalMockItems}). Continuing starts a{" "}
                  <strong>Repeat Practice Mock</strong> that prioritizes unseen, previously missed,
                  and least-recently-seen items with reshuffled options. It is strictly{" "}
                  <strong>excluded from Simulated Readiness Score rollups</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pl-7">
              <button
                type="button"
                disabled={busy}
                onClick={() => void startSitting(true)}
                data-testid="confirm-repeat-mock-button"
                className="min-h-[38px] rounded-[var(--radius-md)] bg-[var(--status-amber)] px-4 text-sm font-medium text-[var(--ink-on-sand)] disabled:opacity-60"
              >
                {busy ? "Starting…" : "Yes, start Repeat Practice Mock"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmRepeatOpen(false)}
                className="min-h-[38px] rounded-[var(--radius-md)] border border-[var(--border-default)] px-4 text-sm text-[var(--ink-secondary)]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {/* Simulated Readiness Score Card */}
        <div className="mt-6 grid gap-4 border-t border-[var(--border-subtle)] pt-6 md:grid-cols-3">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-4 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Simulated Readiness Score
              </span>
              {readiness.staleness.isStale ? (
                <span
                  data-testid="readiness-stale-badge"
                  className="font-metrics rounded-[var(--radius-sm)] border border-[var(--status-amber)] px-2 py-0.5 text-[11px] text-[var(--status-amber)]"
                >
                  {readiness.staleness.badgeLabel}
                </span>
              ) : null}
            </div>
            <div
              data-testid="hub-readiness-score"
              className="font-metrics text-3xl text-[var(--ink-primary)]"
            >
              {readiness.latestScore !== null ? `${readiness.latestScore}` : "—"}
              <span className="ml-1.5 text-sm text-[var(--ink-muted)]">/ 1,000</span>
            </div>
            {readiness.trend ? (
              <p className="inline-flex items-center gap-1 text-xs text-[var(--ink-secondary)]">
                {readiness.trend.direction === "up" ? (
                  <TrendingUp className="h-3.5 w-3.5 text-[var(--status-emerald)]" />
                ) : readiness.trend.direction === "down" ? (
                  <TrendingDown className="h-3.5 w-3.5 text-[var(--status-coral)]" />
                ) : null}
                <span>
                  {readiness.trend.delta >= 0 ? `+${readiness.trend.delta}` : readiness.trend.delta}{" "}
                  vs previous Strict Mock ({readiness.trend.previousScore})
                </span>
              </p>
            ) : null}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-4 space-y-1.5">
            <span className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Coverage Progression
            </span>
            <p
              data-testid="hub-coverage-label"
              className="flex items-center gap-2 text-sm font-medium text-[var(--accent-sand)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{readiness.coverage.label}</span>
            </p>
            <p className="text-xs text-[var(--ink-muted)]">
              {readiness.uniqueStrictItemCount} unique unseen Strict Mock items completed.
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-4 space-y-1.5">
            <span className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Two-Signal Health
            </span>
            <p className="font-metrics text-sm text-[var(--ink-primary)]">
              Retention R(t):{" "}
              {readiness.weightedRetention !== null
                ? `${Math.round(readiness.weightedRetention * 100)}%`
                : "—"}
            </p>
            {readiness.staleness.reasons.length > 0 ? (
              <ul className="space-y-0.5 text-xs text-[var(--status-amber)]">
                {readiness.staleness.reasons.map((reason) => (
                  <li key={reason}>{STALE_REASON_COPY[reason] ?? reason}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[var(--ink-muted)]">
                Strict readiness flags Stale after 14 days, weighted R(t) &lt; 0.80, or blueprint
                updates.
              </p>
            )}
          </div>
        </div>

        {readiness.history.length >= 2 ? (
          <div className="mt-5 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-4">
            <LazyMockTrendChart history={readiness.history} />
          </div>
        ) : null}

        <p
          data-testid="hub-disclaimer"
          className="mt-5 text-xs leading-[1.55] text-[var(--ink-muted)]"
        >
          {readiness.disclaimer}
        </p>
      </section>

      {/* Past Sittings */}
      <section className="space-y-3" aria-labelledby="mock-history-heading">
        <h2
          id="mock-history-heading"
          className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
        >
          Sitting History
        </h2>
        {overview.history.length === 0 ? (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 text-sm text-[var(--ink-secondary)]">
            No completed Mock Exam sittings yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            <table className="w-full text-left text-sm" data-testid="mock-history-table">
              <thead className="border-b border-[var(--border-subtle)] text-xs text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Scenarios</th>
                  <th className="px-4 py-3 font-medium">Raw Score</th>
                  <th className="px-4 py-3 font-medium">Readiness Score</th>
                  <th className="px-4 py-3 font-medium">Report</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {overview.history.map((entry) => (
                  <tr key={entry.sessionId}>
                    <td className="px-4 py-3">
                      <span
                        className={`font-metrics rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] ${
                          entry.mode === "strict"
                            ? "border-[var(--status-emerald)] text-[var(--status-emerald)]"
                            : "border-[var(--status-amber)] text-[var(--status-amber)]"
                        }`}
                      >
                        {entry.mode === "strict" ? "Strict Mock Exam" : "Repeat Practice Mock"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[var(--ink-secondary)]">{entry.status}</td>
                    <td className="font-metrics px-4 py-3 text-xs text-[var(--ink-secondary)]">
                      {entry.sampledScenarios.join(", ")}
                    </td>
                    <td className="font-metrics px-4 py-3 text-[var(--ink-primary)]">
                      {entry.scoreCorrect} / {entry.itemCount}
                    </td>
                    <td className="font-metrics px-4 py-3 text-[var(--ink-primary)]">
                      {entry.simulatedReadinessScore !== null
                        ? `${entry.simulatedReadinessScore}`
                        : "Excluded"}
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/mocks/${entry.sessionId}`}
                        className="text-xs font-medium text-[var(--accent-sand)] underline-offset-2 hover:underline"
                      >
                        View report
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
