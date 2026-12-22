import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { getDb, getPool } from "@/db/client";
import { handleCronWorkerGet } from "@/lib/api/cron-handler";
import { getRuntimeTeiEmbeddingAdapter } from "@/lib/rag/runtime";
import { getRuntimeLithosAiAdapter } from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function hasConfiguredLithosAiKey(): boolean {
  const key = process.env.LITHOSAI_API_KEY?.trim() ?? "";
  return key.length > 0 && !key.startsWith("replace_with_");
}

export async function GET(request: NextRequest) {
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required.");
  }

  return handleCronWorkerGet(request, {
    db: getDb(),
    pool: getPool(),
    databaseUrl,
    clock: new SystemClock(),
    cronSecret: process.env.CRON_SECRET,
    quotaConfig: parseQuotaConfig(process.env),
    model: hasConfiguredLithosAiKey() ? getRuntimeLithosAiAdapter() : null,
    embeddingPort: getRuntimeTeiEmbeddingAdapter(),
    extractionModel: process.env.LITHOSAI_MODEL?.trim() || LITHOSAI_TUTOR_MODEL,
  });
}
