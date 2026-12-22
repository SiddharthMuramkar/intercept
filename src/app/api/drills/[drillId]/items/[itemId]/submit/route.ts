import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { handleDrillItemSubmit } from "@/lib/api/drills-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ drillId: string; itemId: string }> },
) {
  const { drillId, itemId } = await context.params;
  return handleDrillItemSubmit(request, drillId, itemId, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
