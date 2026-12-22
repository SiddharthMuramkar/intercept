import { getDb } from "@/db/client";
import { handleAttemptGet } from "@/lib/api/test-attempts-handler";
import { getStaticAssessmentCatalog } from "@/lib/assessment/static-catalog";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await context.params;
  return handleAttemptGet(attemptId, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
