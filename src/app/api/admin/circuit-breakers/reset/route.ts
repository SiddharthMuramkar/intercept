import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb } from "@/db/client";
import { handleAdminBreakerResetPost } from "@/lib/api/admin-breakers-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleAdminBreakerResetPost(request, {
    auth: workosAuthAdapter,
    db: getDb(),
    clock: new SystemClock(),
    quotaConfig: parseQuotaConfig(process.env),
  });
}
