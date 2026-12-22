import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { RoadmapView } from "@/components/roadmap-view";
import { SystemClock } from "@/core/ports/clock";
import { computeRoadmapOverview } from "@/core/roadmap/topics";
import { getDb } from "@/db/client";
import { getLearnerLessonProgress } from "@/db/repositories/learner-progress";
import { loadLearnerReadinessSnapshot } from "@/db/repositories/readiness";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { loadLearnerMemoryOverview } from "@/lib/memory/memory-view-service";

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

  const now = new SystemClock().now();
  const [progress, memory, readiness] = await Promise.all([
    getLearnerLessonProgress(db, resolved.learner.learnerId),
    loadLearnerMemoryOverview(db, resolved.learner.learnerId, now),
    loadLearnerReadinessSnapshot(db, resolved.learner.learnerId, now),
  ]);
  const overview = computeRoadmapOverview(progress);

  return (
    <AppShell>
      <RoadmapView overview={overview} upNextCards={memory.upNextCards} readiness={readiness} />
    </AppShell>
  );
}
