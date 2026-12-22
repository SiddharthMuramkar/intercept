import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb, getPool } from "@/db/client";
import { handleAdminOpsTestAndResumePost } from "@/lib/api/admin-ops-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { evaluateAndDispatchOpsAlerts } from "@/lib/observability/ops-monitor";
import { getRuntimeLithosAiAdapter } from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";

export async function POST() {
  const db = getDb();
  const pool = getPool();
  const quotaConfig = parseQuotaConfig(process.env);
  return handleAdminOpsTestAndResumePost({
    auth: workosAuthAdapter,
    db,
    pool,
    clock: new SystemClock(),
    quotaConfig,
    probeModel: getRuntimeLithosAiAdapter({ maxPreFirstChunkRetries: 0 }),
    onAlertCheckNeeded: async () => {
      await evaluateAndDispatchOpsAlerts({ db, pool, quotaConfig });
    },
  });
}
