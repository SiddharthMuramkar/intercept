import { ArrowRight, ArrowUpRight, BookOpen, CheckCircle2, Circle, Layers } from "lucide-react";
import Link from "next/link";
import type { UpNextCard } from "@/core/memory/up-next-ranker";
import { READINESS_DISCLAIMER } from "@/core/mock-exam/constants";
import type { ReadinessSnapshot } from "@/core/mock-exam/scoring";
import {
  CCAR_F_EXAM_GUIDE_PDF_URL,
  CCAR_F_EXAM_SPECS,
  type RoadmapOverview,
} from "@/core/roadmap/topics";

interface RoadmapViewProps {
  overview: RoadmapOverview;
  upNextCards?: readonly UpNextCard[];
  readiness?: ReadinessSnapshot;
}

export function RoadmapView({ overview, upNextCards = [], readiness }: RoadmapViewProps) {
  const hasStrictSitting = readiness !== undefined && readiness.latestScore !== null;
  const readinessDisclaimer = readiness?.disclaimer ?? READINESS_DISCLAIMER;
  const trendText = readiness?.trend
    ? `${readiness.trend.delta > 0 ? "+" : ""}${readiness.trend.delta} vs prior Strict Mock`
    : null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-8">
      {/* Hero & Blueprint Orientation */}
      <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3 max-w-[62ch]">
            <p className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              Exam Blueprint v{overview.blueprintVersion} · Open Field Guide · No Baseline Gate
            </p>
            <h1 className="font-display text-[32px] sm:text-[40px] leading-[1.08] tracking-[-0.015em] text-[var(--ink-primary)]">
              {CCAR_F_EXAM_SPECS.credentialName}
            </h1>
            <p className="text-[15px] sm:text-base leading-[1.62] text-[var(--ink-secondary)]">
              Move freely across all six Topics—36 interactive Lesson and Test pairs covering every
              Exam Domain, all 30 Task Statements, and all 6 production Exam Scenarios. Follow the
              recommended sequence from Topic 1 through Topic 6 or jump directly to the
              architectural trade-offs you want to sharpen first.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row lg:flex-col lg:items-end shrink-0">
            <a
              href={CCAR_F_EXAM_GUIDE_PDF_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="exam-guide-pdf-link"
              className="inline-flex items-center justify-center gap-2 min-h-[40px] rounded-[var(--radius-md)] bg-[var(--accent-sand)] px-4 py-2 text-sm font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)] transition-colors"
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Official CCAR-F v1.2 Exam Guide (PDF)</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <span className="font-metrics text-xs text-[var(--ink-muted)]">
              Optional warm-up reference · Intercept Assessment Items are 100% original
            </span>
          </div>
        </div>

        {/* Exam Specs & Overall Completion Strip */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-5 sm:grid-cols-4">
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-3.5 py-2.5">
            <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Exam Format
            </div>
            <div className="font-metrics mt-1 text-sm text-[var(--ink-primary)]">
              {CCAR_F_EXAM_SPECS.itemCount} items · {CCAR_F_EXAM_SPECS.timeLimitMinutes} min
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-3.5 py-2.5">
            <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Passing Target
            </div>
            <div className="font-metrics mt-1 text-sm text-[var(--ink-primary)]">
              {CCAR_F_EXAM_SPECS.passingScaledScore} / {CCAR_F_EXAM_SPECS.scaleMax} scaled
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-3.5 py-2.5">
            <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Curriculum Progress
            </div>
            <div
              data-testid="overall-completion"
              className="font-metrics mt-1 text-sm text-[var(--accent-sand)]"
            >
              {overview.completedLessons} / {overview.totalLessons} Lessons (
              {overview.completionPct}
              %)
            </div>
          </div>
          <div className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-terminal)] px-3.5 py-2.5">
            <div className="font-metrics text-[11px] uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Simulated Readiness
            </div>
            <div
              data-testid="roadmap-readiness-stat"
              className="font-metrics mt-1 flex flex-wrap items-center gap-1.5 text-sm text-[var(--ink-secondary)]"
            >
              {hasStrictSitting ? (
                <>
                  <span className="text-[var(--accent-sand)]">{readiness.latestScore}</span>
                  <span className="text-xs text-[var(--ink-muted)]">/ 1,000</span>
                  {readiness.staleness.isStale ? (
                    <span
                      data-testid="roadmap-readiness-stale-badge"
                      className="rounded-[var(--radius-sm)] border border-[var(--status-amber)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--status-amber)]"
                    >
                      {readiness.staleness.badgeLabel ?? "Stale"}
                    </span>
                  ) : null}
                </>
              ) : (
                <span>Unverified · Mock Exam</span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Open 6-Topic Roadmap Grid */}
      <section aria-labelledby="roadmap-topics-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2
              id="roadmap-topics-heading"
              className="font-display text-[26px] leading-[1.15] text-[var(--ink-primary)]"
            >
              Six-Topic Study Roadmap
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Recommended order: Topic 1 → Topic 6 → Strict Mock Exam. Every Topic is open now.
            </p>
          </div>
          <span className="font-metrics text-xs text-[var(--ink-muted)]">
            6 Topics · 36 Lesson → Test pairs
          </span>
        </div>

        <ol className="grid gap-4 md:grid-cols-2" data-testid="roadmap-topic-list">
          {overview.topics.map(
            ({ topic, completedLessons, inProgressLessons, totalLessons, completionPct }) => {
              const isComplete = completedLessons === totalLessons && totalLessons > 0;
              const statusText = isComplete
                ? "Completed"
                : inProgressLessons > 0 || completedLessons > 0
                  ? "In progress"
                  : "Open";

              return (
                <li key={topic.topicId} data-testid={`topic-card-${topic.sortOrder}`}>
                  <article className="group flex h-full flex-col justify-between rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-default)] hover:bg-[var(--bg-elevated)]">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                          Topic 0{topic.sortOrder}
                        </span>
                        <div className="flex items-center gap-2">
                          {topic.examWeightPct !== null ? (
                            <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
                              {topic.examWeightPct}% exam weight
                            </span>
                          ) : (
                            <span className="font-metrics inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-xs text-[var(--status-teal)]">
                              <Layers className="h-3 w-3" aria-hidden="true" />
                              <span>All 6 Exam Scenarios</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <h3 className="font-display text-[24px] leading-[1.15] text-[var(--ink-primary)]">
                          {topic.title}
                        </h3>
                        <p className="font-metrics mt-1 text-xs text-[var(--ink-muted)]">
                          {topic.scopeLabel}
                        </p>
                      </div>

                      <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
                        {topic.subtitle}
                      </p>
                    </div>

                    <div className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-metrics text-[var(--ink-secondary)]">
                          {isComplete ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-[var(--status-emerald)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="h-3.5 w-3.5 text-[var(--ink-muted)]"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {completedLessons} / {totalLessons} Lessons · {statusText}
                          </span>
                        </span>
                        <span className="font-metrics text-[var(--ink-muted)]">
                          {topic.testItemCount} Test items
                        </span>
                      </div>

                      <div
                        role="progressbar"
                        aria-label={`${topic.title} completion`}
                        aria-valuenow={completionPct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-terminal)]"
                      >
                        <div
                          className="h-full rounded-full bg-[var(--accent-sand)] transition-all"
                          style={{ width: `${completionPct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="font-metrics text-[11px] text-[var(--ink-muted)]">
                          {topic.lessonCount} Lessons · {topic.lessonCount} Tests
                        </span>
                        <Link
                          href={`/topics/${topic.topicId}`}
                          className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--accent-sand)] hover:border-[var(--accent-sand)] hover:bg-[var(--bg-elevated)] transition-colors"
                        >
                          <span>Open Topic</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </article>
                </li>
              );
            },
          )}
        </ol>
      </section>

      {/* Calm 3-Card Up Next Spaced Review Strip */}
      <section aria-labelledby="up-next-heading" className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <h2
              id="up-next-heading"
              className="font-display text-[24px] leading-[1.15] text-[var(--ink-primary)]"
            >
              Up Next Spaced Review
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              At most three calm actions prioritizing regressed Misconceptions, active assessment
              flags, decaying Concepts, and unpracticed Exam Scenarios 4 &amp; 6.
            </p>
          </div>
          <Link
            href="/memory"
            className="font-metrics inline-flex items-center gap-1 text-xs text-[var(--status-cobalt)] hover:text-[var(--accent-sand)] transition-colors"
          >
            <span>Inspect Learner Memory</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {upNextCards.length > 0 ? (
          <ol className="grid gap-4 md:grid-cols-3" data-testid="up-next-strip">
            {upNextCards.slice(0, 3).map((card, index) => (
              <li key={card.id} data-testid={`up-next-card-${index + 1}`}>
                <article className="flex h-full flex-col justify-between gap-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
                        {card.metaLabel}
                      </span>
                    </div>
                    <h3 className="text-[15px] font-medium leading-[1.35] text-[var(--ink-primary)]">
                      {card.title}
                    </h3>
                    <p className="text-xs leading-[1.55] text-[var(--ink-secondary)]">
                      {card.reason}
                    </p>
                  </div>
                  <div className="pt-1">
                    <Link
                      href={card.href}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--accent-sand)] hover:border-[var(--accent-sand)] hover:bg-[var(--bg-elevated)] transition-colors"
                    >
                      <span>{card.ctaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              </li>
            ))}
          </ol>
        ) : (
          <div className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2">
            <p className="text-sm text-[var(--ink-primary)]">
              Focused review cards surface automatically as you complete Lesson Tests and Scenario
              Drills.
            </p>
            <div className="pt-1">
              <Link
                href="/drills"
                className="inline-flex items-center gap-1.5 min-h-[36px] rounded-[var(--radius-md)] border border-[var(--border-interactive)] bg-[var(--bg-canvas)] px-3.5 text-xs font-medium text-[var(--accent-sand)] hover:border-[var(--accent-sand)] hover:bg-[var(--bg-elevated)] transition-colors"
              >
                <span>Launch Scenario Drills</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        <div
          data-testid="roadmap-readiness-card"
          className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--ink-muted)]">
              Simulated Readiness Score
            </div>
            {readiness?.staleness.isStale ? (
              <span
                data-testid="roadmap-readiness-card-stale-badge"
                className="font-metrics rounded-[var(--radius-sm)] border border-[var(--status-amber)] px-2 py-0.5 text-[11px] text-[var(--status-amber)]"
              >
                {readiness.staleness.badgeLabel ?? "Stale"}
              </span>
            ) : null}
          </div>
          {hasStrictSitting ? (
            <div className="space-y-1">
              <div className="flex flex-wrap items-baseline gap-3">
                <span
                  data-testid="roadmap-readiness-score"
                  className="font-metrics text-2xl text-[var(--accent-sand)]"
                >
                  {readiness.latestScore} / 1,000
                </span>
                <span
                  data-testid="roadmap-readiness-coverage"
                  className="font-metrics text-xs text-[var(--ink-secondary)]"
                >
                  {readiness.coverage.label}
                </span>
                {trendText ? (
                  <span
                    data-testid="roadmap-readiness-trend"
                    className="font-metrics text-xs text-[var(--ink-muted)]"
                  >
                    {trendText}
                  </span>
                ) : null}
              </div>
            </div>
          ) : (
            <p
              data-testid="roadmap-readiness-coverage"
              className="text-sm text-[var(--ink-primary)]"
            >
              {readiness?.coverage.label ?? "Unverified — take a Strict Mock Exam"}
            </p>
          )}
          <p
            data-testid="roadmap-readiness-disclaimer"
            className="text-xs leading-[1.55] text-[var(--ink-muted)]"
          >
            {readinessDisclaimer}
          </p>
          <div className="pt-1">
            <Link
              href="/mocks"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-sand)] underline-offset-2 hover:underline"
            >
              <span>Open Mock Exams</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
