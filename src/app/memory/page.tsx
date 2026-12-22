import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { MemoryView } from "@/components/memory-view";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { loadLearnerMemoryOverview } from "@/lib/memory/memory-view-service";

export const dynamic = "force-dynamic";

export default async function MemoryPage() {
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

  const overview = await loadLearnerMemoryOverview(
    db,
    resolved.learner.learnerId,
    new SystemClock().now(),
  );

  return (
    <AppShell breadcrumb="Learner Memory">
      <MemoryView initialOverview={overview} />
    </AppShell>
  );
}
