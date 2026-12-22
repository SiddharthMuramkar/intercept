import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { handleDrillStart } from "@/lib/api/drills-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleDrillStart(request, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
