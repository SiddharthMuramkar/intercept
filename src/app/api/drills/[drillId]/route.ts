import { getDb } from "@/db/client";
import { handleDrillGet } from "@/lib/api/drills-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ drillId: string }> }) {
  const { drillId } = await context.params;
  return handleDrillGet(drillId, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
