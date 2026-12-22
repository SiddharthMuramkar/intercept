import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getDb } from "@/db/client";
import { getRegisteredLesson } from "@/features/lesson/server/lesson-registry";
import { TestRunner } from "@/features/test/components/test-runner";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

interface TestPageProps {
  params: Promise<{ lessonId: string }>;
}

/**
 * Lesson Test. Only the Lesson id, title and item count cross into the client bundle and
 * RSC payload; items themselves arrive through the keyless attempt API.
 */
export default async function LessonTestPage({ params }: TestPageProps) {
  const { lessonId } = await params;
  const lesson = getRegisteredLesson(lessonId);
  if (!lesson) {
    notFound();
  }

  const resolved = await resolveVerifiedLearner(workosAuthAdapter, getDb());
  if (!resolved.ok) {
    if (resolved.code === "email_verification_required") {
      redirect("/auth/verify-email");
    }
    if (resolved.code === "learner_suspended") {
      redirect("/auth/suspended");
    }
    redirect("/login");
  }

  const itemCount = getStaticAssessmentCatalog().getLessonTestItems(lessonId).length;
  if (itemCount === 0) {
    return (
      <AppShell breadcrumb="Test">
        <div className="mx-auto max-w-xl space-y-3 px-4 py-12" data-testid="test-placeholder">
          <h1 className="font-display text-[28px] text-[var(--ink-primary)]">Test coming soon</h1>
          <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
            The Test for this Lesson is not available yet.
          </p>
          <Link
            href={`/learn/${lessonId}`}
            className="inline-flex min-h-[36px] items-center text-sm text-[var(--accent-sand)] underline-offset-2 hover:underline"
          >
            Back to the Lesson
          </Link>
        </div>
      </AppShell>
    );
  }

  const hasInProgressAttempt = await hasActiveTestAttempt(
    getDb(),
    resolved.learner.learnerId,
    lessonId,
  );

  return (
    <AppShell breadcrumb={`Test · ${lesson.meta.title}`}>
      <TestRunner
        lessonId={lessonId}
        lessonTitle={lesson.meta.title}
        itemCount={itemCount}
        hasInProgressAttempt={hasInProgressAttempt}
      />
    </AppShell>
  );
}
