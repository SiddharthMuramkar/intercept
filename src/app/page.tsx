import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { RoadmapView } from "@/components/roadmap-view";
import { computeRoadmapOverview } from "@/core/roadmap/topics";
import { getDb } from "@/db/client";
import { getLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
  const overview = computeRoadmapOverview(progress);

  return (
    <AppShell>
      <RoadmapView overview={overview} />
    </AppShell>
  );
}
