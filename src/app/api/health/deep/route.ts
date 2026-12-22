import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb, getPool } from "@/db/client";
import { handleDeepHealthGet } from "@/lib/api/deep-health-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return handleDeepHealthGet(request, {
    auth: workosAuthAdapter,
    db: getDb(),
    pool: getPool(),
    clock: new SystemClock(),
    quotaConfig: parseQuotaConfig(process.env),
    opsHealthToken: process.env.OPS_HEALTH_TOKEN ?? "",
  });
}
