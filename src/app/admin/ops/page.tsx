import { redirect } from "next/navigation";
import { AdminOpsDenied, AdminOpsView } from "@/components/admin-ops-view";
import { AppShell } from "@/components/app-shell";
import { SystemClock } from "@/core/ports/clock";
import { isOperatorWorkosUserId, parseQuotaConfig } from "@/core/quotas/config";
import { getDb, getPool } from "@/db/client";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { loadOpsDashboardPayload } from "@/lib/observability/ops-monitor";

export const dynamic = "force-dynamic";

export default async function AdminOpsPage() {
  const db = getDb();
  const quotaConfig = parseQuotaConfig(process.env);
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

  if (!isOperatorWorkosUserId(resolved.identity.workosUserId, quotaConfig)) {
    return (
      <AppShell breadcrumb="Operations">
        <AdminOpsDenied />
      </AppShell>
    );
  }

  const initialData = await loadOpsDashboardPayload({
    db,
    pool: getPool(),
    quotaConfig,
    now: new SystemClock().now(),
  });

  return (
    <AppShell breadcrumb="Operations">
      <AdminOpsView initialData={initialData} />
    </AppShell>
  );
}
