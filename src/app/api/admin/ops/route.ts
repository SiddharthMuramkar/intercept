import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb, getPool } from "@/db/client";
import { handleAdminOpsGet } from "@/lib/api/admin-ops-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleAdminOpsGet({
    auth: workosAuthAdapter,
    db: getDb(),
    pool: getPool(),
    clock: new SystemClock(),
    quotaConfig: parseQuotaConfig(process.env),
  });
}
