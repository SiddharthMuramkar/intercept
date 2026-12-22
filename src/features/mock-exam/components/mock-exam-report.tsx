"use client";

import { ArrowLeft, MessageCircleQuestion, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { TutorChat } from "@/features/tutor/components/tutor-chat";
import type { DisplayLetter } from "@/lib/assessment/views";
import type { FinalizedMockSessionView, MockDebriefItemView } from "@/lib/mock-exam/views";

const LazyMockReportCharts = dynamic(
  () => import("./mock-report-charts").then((mod) => mod.MockReportCharts),
  {
    ssr: false,
    loading: () => (
      <div className="h-[260px] w-full animate-pulse rounded-[var(--radius-lg)] bg-[var(--bg-surface)]" />
    ),
  },
);

const LETTERS: readonly DisplayLetter[] = ["A", "B", "C", "D"];
type FilterKind = "all" | "incorrect" | "unanswered" | "flagged";

export function MockExamReport({ data }: { readonly data: FinalizedMockSessionView }) {
  const [filter, setFilter] = useState<FilterKind>("all");
  const { report, readiness } = data;
  const rawPct = Math.round((report.scoreCorrect / Math.max(1, report.scoreTotal)) * 100);

  const filteredItems = useMemo(() => {
    if (filter === "incorrect") {
      return data.items.filter((i) => i.selectedDisplay !== null && !i.isCorrect);
    }
    if (filter === "unanswered") {
      return data.items.filter((i) => i.selectedDisplay === null);
    }
    if (filter === "flagged") {
      return data.items.filter((i) => i.flagged);
    }
    return data.items;
  }, [data.items, filter]);

  return (
    <div
      className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6"
      data-testid="mock-exam-report"
      data-mode={data.mode}
    >
      <Link
        href="/mocks"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-sand)] underline-offset-2 hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Back to Mock Exams</span>
      </Link>

      {/* Pearson-style Score Summary */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`font-metrics rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-xs ${
                  data.mode === "strict"
                    ? "border-[var(--status-emerald)] text-[var(--status-emerald)]"
                    : "border-[var(--status-amber)] text-[var(--status-amber)]"
                }`}
              >
                {data.mode === "strict" ? "Strict Mock Exam" : "Repeat Practice Mock"}
              </span>
              <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
                Status: {data.status}
              </span>
              {data.mode === "strict" && readiness.staleness.isStale ? (
                <span
                  data-testid="report-stale-badge"
                  className="font-metrics rounded-[var(--radius-sm)] border border-[var(--status-amber)] px-2 py-0.5 text-xs text-[var(--status-amber)]"
                >
                  {readiness.staleness.badgeLabel}
                </span>
              ) : null}
            </div>
            <h1 className="font-display text-[32px] leading-[1.1] text-[var(--ink-primary)]">
              {data.mode === "strict"
                ? "Simulated Readiness Report"
                : "Repeat Practice Mock Report"}
            </h1>
            <p className="font-metrics text-xs text-[var(--ink-muted)]">
              Exam Blueprint v{data.blueprintVersion} · Exam Scenarios:{" "}
              {data.sampledScenarios.join(", ")}
            </p>
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-6 py-4 text-center">
            {data.mode === "strict" && report.simulatedReadinessScore !== null ? (
              <>
                <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                  Simulated Readiness Score
                </div>
                <div
                  data-testid="report-readiness-score"
                  className="font-metrics mt-1 text-4xl text-[var(--accent-sand)]"
                >
                  {report.simulatedReadinessScore}
                </div>
                <div className="font-metrics text-xs text-[var(--ink-muted)]">
                  100–1,000 scale · 720 target
                </div>
              </>
            ) : (
              <>
                <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--status-amber)]">
                  Excluded from Readiness
                </div>
                <div
                  data-testid="report-repeat-excluded"
                  className="font-metrics mt-1 text-lg text-[var(--ink-primary)]"
                >
                  Repeat Practice Mock
                </div>
                <div className="font-metrics text-xs text-[var(--ink-muted)]">
                  Strict Mock rollups unchanged
                </div>
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3">
            <div className="font-metrics text-[11px] uppercase text-[var(--ink-muted)]">
              Raw Score
            </div>
            <div data-testid="report-raw-score" className="font-metrics mt-1 text-lg">
              {report.scoreCorrect} / {report.scoreTotal} ({rawPct}%)
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3">
            <div className="font-metrics text-[11px] uppercase text-[var(--ink-muted)]">
              Answered / Unanswered
            </div>
            <div className="font-metrics mt-1 text-lg">
              {report.answeredCount} / {report.unansweredCount}
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3">
            <div className="font-metrics text-[11px] uppercase text-[var(--ink-muted)]">
              Coverage
            </div>
            <div
              data-testid="report-coverage-label"
              className="mt-1 flex items-center gap-1.5 text-sm text-[var(--accent-sand)]"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{readiness.coverage.label}</span>
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] p-3">
            <div className="font-metrics text-[11px] uppercase text-[var(--ink-muted)]">
              FSRS-7 Updates
            </div>
            <div className="font-metrics mt-1 text-lg">{report.memoryReviewCount} items</div>
          </div>
        </div>

        <p
          data-testid="report-disclaimer"
          className="rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-3.5 py-2.5 text-xs leading-[1.55] text-[var(--ink-muted)]"
        >
          {report.disclaimer} Unanswered items on timeout or abandonment score 0 on this report
          without emitting FSRS-7 Again penalties into Learner Memory.
        </p>
      </section>

      {/* Lazy-Loaded Charts */}
      <LazyMockReportCharts
        domainBreakdown={report.domainBreakdown}
        scenarioBreakdown={report.scenarioBreakdown}
        history={readiness.history}
      />

      {/* Unlocked Post-Exam Tutor Debrief (Zero Widget Tools) */}
      <aside
        aria-label="Tutor debrief"
        data-testid="mock-tutor-debrief-slot"
        className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="flex items-center gap-2 text-sm font-medium text-[var(--ink-primary)]">
          <MessageCircleQuestion className="h-4 w-4 text-[var(--accent-sand)]" aria-hidden="true" />
          <span>Post-Exam Tutor Debrief</span>
        </h2>
        <p className="text-xs text-[var(--ink-secondary)]">
          Your Mock Exam is finalized. Ask the Tutor to walk through any Exam Domain trade-off or
          distractor rationale. Widget mutations are disabled during debriefs.
        </p>
        <TutorChat
          scope={{ scopeType: "mock_debrief", mockSessionId: data.sessionId }}
          active={true}
        />
      </aside>

      {/* Filterable Item-by-Item Debrief */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[26px] text-[var(--ink-primary)]">Item Review</h2>
          <div className="flex flex-wrap gap-2">
            {(["all", "incorrect", "unanswered", "flagged"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={filter === kind}
                onClick={() => setFilter(kind)}
                className="min-h-[34px] rounded-[var(--radius-sm)] border border-[var(--border-default)] px-3 text-xs capitalize text-[var(--ink-secondary)] aria-pressed:border-[var(--accent-sand)] aria-pressed:text-[var(--accent-sand)]"
              >
                {kind}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {filteredItems.map((item) => (
            <DebriefCard key={item.itemId} item={item} />
          ))}
        </div>
      </section>
    </div>
  );
}

function DebriefCard({ item }: { readonly item: MockDebriefItemView }) {
  const statusLabel =
    item.selectedDisplay === null
      ? "Unanswered (scored 0)"
      : item.isCorrect
        ? "Correct"
        : "Incorrect";

  return (
    <article
      data-testid={`mock-debrief-item-${item.position}`}
      className="space-y-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-metrics text-[var(--accent-sand-dim)]">Q{item.position}</span>
        <span className="font-metrics text-[var(--ink-muted)]">
          {item.scenarioId} · {item.examDomain}
        </span>
        <span
          className={`font-metrics ${
            item.isCorrect
              ? "text-[var(--status-emerald)]"
              : item.selectedDisplay === null
                ? "text-[var(--ink-muted)]"
                : "text-[var(--status-coral)]"
          }`}
        >
          {statusLabel}
        </span>
        {item.flagged ? (
          <span className="font-metrics text-[var(--status-amber)]">· Flagged</span>
        ) : null}
      </div>

      <p className="text-sm leading-[1.6] text-[var(--ink-primary)]">{item.stem}</p>

      <ul className="space-y-2">
        {LETTERS.map((letter) => (
          <li
            key={letter}
            className={`rounded-[var(--radius-sm)] border p-3 text-xs leading-[1.55] ${
              letter === item.correctDisplay
                ? "border-[var(--status-emerald)]"
                : letter === item.selectedDisplay
                  ? "border-[var(--status-coral)]"
                  : "border-[var(--border-subtle)]"
            }`}
          >
            <p className="text-[var(--ink-primary)]">
              <span className="font-metrics mr-2 text-[var(--accent-sand-dim)]">{letter}</span>
              {item.options[letter]}
              {letter === item.correctDisplay ? <strong> · Correct</strong> : null}
              {letter === item.selectedDisplay ? <strong> · Your choice</strong> : null}
            </p>
            <p className="mt-1 text-[var(--ink-secondary)]">{item.optionRationales[letter]}</p>
          </li>
        ))}
      </ul>

      <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">{item.correctRationale}</p>
      {item.misconception ? (
        <p className="rounded-[var(--radius-sm)] bg-[var(--bg-elevated)] px-3 py-2 text-xs text-[var(--ink-secondary)]">
          <strong className="text-[var(--ink-primary)]">
            {item.misconception.code}: {item.misconception.title}.
          </strong>{" "}
          {item.misconception.remediationHint}
        </p>
      ) : null}
    </article>
  );
}
