import { getDb } from "@/db/client";
import { handleDrillMetaGet } from "@/lib/api/drills-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleDrillMetaGet({
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
