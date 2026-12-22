import Link from "next/link";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { hasRegisteredLesson } from "@/features/lesson/server/lesson-registry";

export const dynamic = "force-dynamic";

interface TestPageProps {
  params: Promise<{ lessonId: string }>;
}

/** Placeholder landing for "Skip to Test"; the Test experience itself ships separately. */
export default async function LessonTestPlaceholderPage({ params }: TestPageProps) {
  const { lessonId } = await params;
  if (!hasRegisteredLesson(lessonId)) {
    notFound();
  }
  return (
    <AppShell breadcrumb="Test">
      <div className="mx-auto max-w-xl space-y-3 px-4 py-12" data-testid="test-placeholder">
        <h1 className="font-display text-[28px] text-[var(--ink-primary)]">Test coming soon</h1>
        <p className="text-sm leading-[1.6] text-[var(--ink-secondary)]">
          The Test for this Lesson is not available yet. Your Widget work is not graded or saved.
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
