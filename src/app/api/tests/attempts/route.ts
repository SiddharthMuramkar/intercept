import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { handleAttemptStart } from "@/lib/api/test-attempts-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleAttemptStart(request, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
