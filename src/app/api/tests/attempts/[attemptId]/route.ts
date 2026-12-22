import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { handleAttemptFlagPatch, handleAttemptGet } from "@/lib/api/test-attempts-handler";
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

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ attemptId: string }> },
) {
  const { attemptId } = await context.params;
  return handleAttemptFlagPatch(request, attemptId, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getStaticAssessmentCatalog(),
  });
}
