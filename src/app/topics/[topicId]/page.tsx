import { ArrowLeft, CheckCircle2, Circle, Clock } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { computeRoadmapOverview, getRoadmapTopicById } from "@/core/roadmap/topics";
import { getDb } from "@/db/client";
import { getSyncedTopicLessonCatalog } from "@/db/repositories/curriculum-catalog";
import { getLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { hasRegisteredLesson } from "@/features/lesson/server/lesson-registry";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

interface TopicPageProps {
  params: Promise<{ topicId: string }>;
}

export default async function TopicDetailPage({ params }: TopicPageProps) {
  const { topicId } = await params;
  const topic = getRoadmapTopicById(topicId);
  if (!topic) {
    notFound();
  }

  const db = getDb();
  const resolved = await resolveVerifiedLearner(workosAuthAdapter, db);

  if (!resolved.ok) {
    if (resolved.code === "email_verification_required") {
      redirect("/auth/verify-email");
    }
    if (resolved.code === "learner_suspended") {
      redirect("/auth/suspended");
    }
    redirect("/login");
  }

  const progress = await getLearnerLessonProgress(db, resolved.learner.learnerId);
  const syncedCatalog = await getSyncedTopicLessonCatalog(db, topic.topicId);
  const overview = computeRoadmapOverview(progress);
  const topicSummary = overview.topics.find((entry) => entry.topic.topicId === topic.topicId);

  return (
    <AppShell breadcrumb={`Topic 0${topic.sortOrder}: ${topic.title}`}>
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 min-h-[36px] text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent-sand)] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to 6-Topic Roadmap</span>
          </Link>
        </div>

        <section className="rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-metrics text-xs uppercase tracking-[0.06em] text-[var(--accent-sand-dim)]">
              Topic 0{topic.sortOrder}
            </span>
            <span className="font-metrics text-xs text-[var(--ink-muted)]">·</span>
            <span className="font-metrics text-xs text-[var(--ink-muted)]">{topic.scopeLabel}</span>
            {topic.examWeightPct !== null ? (
              <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-xs text-[var(--ink-secondary)]">
                {topic.examWeightPct}% exam weight
              </span>
            ) : null}
          </div>
          <h1 className="font-display text-[32px] leading-[1.1] text-[var(--ink-primary)]">
            {topic.title}
          </h1>
          <p className="max-w-[62ch] text-sm sm:text-[15px] leading-[1.6] text-[var(--ink-secondary)]">
            {topic.subtitle}
          </p>
          <div className="font-metrics pt-2 text-xs text-[var(--accent-sand)]">
            {topicSummary?.completedLessons ?? 0} / {topic.lessonCount} Lessons completed ·{" "}
            {topic.testItemCount} original Test items
          </div>
        </section>

        <ol className="space-y-3" data-testid="topic-lesson-list">
          {topic.lessons.map((lesson) => {
            const status = topicSummary?.lessonStatuses[lesson.lessonId] ?? "not_started";
            const synced = syncedCatalog.get(lesson.lessonId);
            return (
              <li
                key={lesson.lessonId}
                data-testid={`topic-lesson-${lesson.lessonId}`}
                className="rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-metrics text-xs text-[var(--accent-sand-dim)]">
                      {lesson.taskStatementId
                        ? `Task ${lesson.taskStatementId}`
                        : `Lesson 6.${lesson.sortOrder}`}
                    </span>
                    <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]">
                      Widget: {lesson.widgetEngineId}
                    </span>
                    {synced?.status === "verified" ? (
                      <span
                        data-testid={`lesson-verified-badge-${lesson.lessonId}`}
                        className="font-metrics rounded-[var(--radius-sm)] border border-[var(--status-emerald)]/40 bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--status-emerald)]"
                      >
                        Verified · {synced.verifiedTestItemCount} Test items
                      </span>
                    ) : null}
                    {lesson.isNewInV12 ? (
                      <span className="font-metrics rounded-[var(--radius-sm)] border border-[var(--status-teal)]/40 bg-[var(--bg-terminal)] px-2 py-0.5 text-[11px] text-[var(--status-teal)]">
                        v1.2 addition
                      </span>
                    ) : null}
                  </div>
                  <h2 className="text-sm sm:text-[15px] font-medium text-[var(--ink-primary)]">
                    {lesson.title}
                  </h2>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {hasRegisteredLesson(lesson.lessonId) ? (
                    <Link
                      href={`/learn/${lesson.lessonId}`}
                      data-testid={`open-lesson-${lesson.lessonId}`}
                      className="inline-flex min-h-[36px] items-center rounded-[var(--radius-md)] border border-[var(--accent-sand)] bg-[var(--accent-sand)] px-3 text-xs font-medium text-[var(--ink-on-sand)] hover:bg-[var(--accent-sand-hover)]"
                    >
                      Open Lesson
                    </Link>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5 font-metrics text-xs text-[var(--ink-secondary)]">
                    {status === "completed" ? (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[var(--status-emerald)]"
                        aria-hidden="true"
                      />
                    ) : status === "in_progress" ? (
                      <Clock
                        className="h-3.5 w-3.5 text-[var(--status-amber)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-[var(--ink-muted)]" aria-hidden="true" />
                    )}
                    <span>
                      {status === "completed"
                        ? "Completed"
                        : status === "in_progress"
                          ? "In progress"
                          : "Ready"}
                    </span>
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </AppShell>
  );
}
