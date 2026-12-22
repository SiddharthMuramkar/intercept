import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { MockHub } from "@/features/mock-exam/components/mock-hub";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";
import { getMockExamOverview } from "@/lib/mock-exam/service";

export const dynamic = "force-dynamic";

export default async function MocksHubPage() {
  const db = getDb();
  const clock = new SystemClock();
  const resolved = await resolveVerifiedLearner(workosAuthAdapter, db, clock);
  if (!resolved.ok) {
    if (resolved.code === "email_verification_required") redirect("/auth/verify-email");
    if (resolved.code === "learner_suspended") redirect("/auth/suspended");
    redirect("/login");
  }

  const overview = await getMockExamOverview(
    { db, clock, catalog: getRuntimeMockExamCatalog() },
    { learnerId: resolved.learner.learnerId },
  );

  return (
    <AppShell breadcrumb="Mock Exams">
      <MockHub initialOverview={overview} />
    </AppShell>
  );
}
