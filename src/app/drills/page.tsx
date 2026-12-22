import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { SystemClock } from "@/core/ports/clock";
import { EXAM_DOMAINS, EXAM_SCENARIOS } from "@/curriculum/registries";
import { getDb } from "@/db/client";
import {
  type DomainDisplayMeta,
  DrillLauncher,
  type ScenarioDisplayMeta,
} from "@/features/drills/components/drill-launcher";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getDrillLauncherMeta } from "@/lib/drills/drill-service";

export const dynamic = "force-dynamic";

export default async function DrillsPage() {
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

  const meta = await getDrillLauncherMeta(
    {
      db: getDb(),
      clock: new SystemClock(),
      catalog: getStaticAssessmentCatalog(),
    },
    { learnerId: resolved.learner.learnerId },
  );

  const scenarios: ScenarioDisplayMeta[] = Object.values(EXAM_SCENARIOS).map((s) => ({
    id: s.id,
    number: s.number,
    name: s.name,
    zeroOfficialSamples: s.zeroOfficialSamples,
  }));
  const domains: DomainDisplayMeta[] = Object.values(EXAM_DOMAINS).map((d) => ({
    id: d.id,
    name: d.name,
    weightPercent: d.weightPercent,
  }));

  return (
    <AppShell breadcrumb="Scenario Drills">
      <DrillLauncher meta={meta} scenarios={scenarios} domains={domains} />
    </AppShell>
  );
}
