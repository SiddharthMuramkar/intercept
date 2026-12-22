import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { DrillWorkspace } from "@/features/drills/components/drill-workspace";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getScenarioDrill } from "@/lib/drills/drill-service";

export const dynamic = "force-dynamic";

const UuidSchema = z.string().uuid();

export default async function DrillSessionPage({
  params,
}: {
  params: Promise<{ drillId: string }>;
}) {
  const { drillId } = await params;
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

  if (!UuidSchema.safeParse(drillId).success) {
    notFound();
  }

  const drill = await getScenarioDrill(
    {
      db: getDb(),
      clock: new SystemClock(),
      catalog: getStaticAssessmentCatalog(),
    },
    { learnerId: resolved.learner.learnerId, drillId },
  );
  if (!drill) {
    notFound();
  }

  return (
    <AppShell breadcrumb="Scenario Drill">
      <DrillWorkspace initialDrill={drill} />
    </AppShell>
  );
}
