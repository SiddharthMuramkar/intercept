import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import {
  DRILL_DOMAIN_IDS,
  DRILL_SCENARIO_IDS,
  type DrillExamDomainId,
  type DrillExamScenarioId,
  type DrillMode,
} from "@/core/drills/selection";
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

interface DrillsPageProps {
  searchParams?: Promise<{
    scenario?: string | string[];
    domain?: string | string[];
    mode?: string | string[];
  }>;
}

function firstParam(val: string | string[] | undefined): string | null {
  if (typeof val === "string") return val;
  if (Array.isArray(val) && typeof val[0] === "string") return val[0];
  return null;
}

export default async function DrillsPage({ searchParams }: DrillsPageProps) {
  const params = searchParams ? await searchParams : {};
  const scenarioParam = firstParam(params.scenario);
  const domainParam = firstParam(params.domain);
  const modeParam = firstParam(params.mode);

  const initialScenario =
    scenarioParam && (DRILL_SCENARIO_IDS as readonly string[]).includes(scenarioParam)
      ? (scenarioParam as DrillExamScenarioId)
      : null;
  const initialDomain =
    domainParam && (DRILL_DOMAIN_IDS as readonly string[]).includes(domainParam)
      ? (domainParam as DrillExamDomainId)
      : null;
  const initialMode: DrillMode | null =
    modeParam === "full_15" || modeParam === "quick_5" ? modeParam : null;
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
      <DrillLauncher
        meta={meta}
        scenarios={scenarios}
        domains={domains}
        initialScenario={initialScenario}
        initialDomain={initialDomain}
        initialMode={initialMode}
      />
    </AppShell>
  );
}
