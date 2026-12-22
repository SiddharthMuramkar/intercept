import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { MockExamReport } from "@/features/mock-exam/components/mock-exam-report";
import { MockExamRunner } from "@/features/mock-exam/components/mock-exam-runner";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";
import { getMockExamSession } from "@/lib/mock-exam/service";

export const dynamic = "force-dynamic";

const UuidSchema = z.string().uuid();

/**
 * Mock Exam session page. While `in_progress`, SSR props contain ONLY lightweight
 * slot metadata (zero stems, options, itemIds, keys, or rationales). Questions load
 * strictly on demand via `GET /api/mocks/sessions/:sessionId/items/:position`.
 */
export default async function MockExamSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  if (!UuidSchema.safeParse(sessionId).success) {
    notFound();
  }

  const db = getDb();
  const clock = new SystemClock();
  const resolved = await resolveVerifiedLearner(workosAuthAdapter, db, clock);
  if (!resolved.ok) {
    if (resolved.code === "email_verification_required") redirect("/auth/verify-email");
    if (resolved.code === "learner_suspended") redirect("/auth/suspended");
    redirect("/login");
  }

  const session = await getMockExamSession(
    { db, clock, catalog: getRuntimeMockExamCatalog() },
    { learnerId: resolved.learner.learnerId, sessionId },
  );
  if (!session) {
    notFound();
  }

  const label = session.mode === "strict" ? "Strict Mock Exam" : "Repeat Practice Mock";

  return (
    <AppShell breadcrumb={label}>
      {session.status === "in_progress" ? (
        <MockExamRunner initialSession={session} />
      ) : (
        <MockExamReport data={session} />
      )}
    </AppShell>
  );
}
