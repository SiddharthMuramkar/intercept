import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleCronTelemetryRollupGet } from "@/lib/api/cron-handler";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(request: NextRequest) {
  return handleCronTelemetryRollupGet(request, {
    db: getDb(),
    clock: new SystemClock(),
    cronSecret: process.env.CRON_SECRET,
  });
}
