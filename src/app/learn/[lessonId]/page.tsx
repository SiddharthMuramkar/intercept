import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { getDb } from "@/db/client";
import { LessonWorkspace } from "@/features/lesson/components/lesson-workspace";
import { lessonProseComponents } from "@/features/lesson/components/prose-components";
import { RuntimeNotes } from "@/features/lesson/components/runtime-notes";
import { LESSON_LAYOUT_COOKIE, parseLayoutCookie } from "@/features/lesson/layout";
import { getRegisteredLesson } from "@/features/lesson/server/lesson-registry";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

interface LessonPageProps {
  params: Promise<{ lessonId: string }>;
}

export default async function LessonPage({ params }: LessonPageProps) {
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

  const tutorLocked = await hasActiveTestAttempt(getDb(), resolved.learner.learnerId, lessonId);

  const cookieStore = await cookies();
  const initialLayout = parseLayoutCookie(cookieStore.get(LESSON_LAYOUT_COOKIE)?.value);
  const { meta, widgetConfig, runtimeNotes, Prose, SimplerProse } = lesson;

  return (
    <AppShell breadcrumb={`Task ${meta.taskStatementId ?? ""} · ${meta.title}`}>
      <LessonWorkspace
        lessonId={meta.lessonId}
        title={meta.title}
        subtitle={meta.subtitle}
        estimatedMinutes={meta.estimatedMinutes}
        taskStatementId={meta.taskStatementId ?? null}
        blueprintVersion={meta.blueprintVersion}
        engineId={widgetConfig.engineId}
        engineConfig={widgetConfig.engineConfig}
        widgetTitle={widgetConfig.title}
        simplerViewSummary={widgetConfig.simplerViewSummary}
        presets={widgetConfig.presets}
        goalSpec={widgetConfig.goalSpec}
        skipToTestHref={`/learn/${meta.lessonId}/test`}
        initialLayout={initialLayout}
        tutorLocked={tutorLocked}
        prose={<Prose components={lessonProseComponents} />}
        simplerProse={<SimplerProse components={lessonProseComponents} />}
        runtimeNotes={<RuntimeNotes notes={runtimeNotes} />}
      />
    </AppShell>
  );
}
