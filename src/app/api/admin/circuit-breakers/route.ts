import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb } from "@/db/client";
import { handleAdminBreakersGet } from "@/lib/api/admin-breakers-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleAdminBreakersGet({
    auth: workosAuthAdapter,
    db: getDb(),
    clock: new SystemClock(),
    quotaConfig: parseQuotaConfig(process.env),
  });
}
