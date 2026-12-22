import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb, getPool } from "@/db/client";
import { handleTutorMessagePost } from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeExtractionEnqueuer } from "@/lib/memory/pgboss-producer";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";
import { hasActiveMockExamSession } from "@/lib/mock-exam/service";
import { evaluateAndDispatchOpsAlerts } from "@/lib/observability/ops-monitor";
import {
  createRuntimeRagRetriever,
  getRuntimeParallelSearchAdapter,
  getSharedParallelBreaker,
} from "@/lib/rag/runtime";
import {
  getRuntimeLithosAiAdapter,
  resolveDrillDebriefTutorContext,
  resolveLessonTutorContext,
  resolveMockDebriefTutorContext,
  resolveTestDebriefTutorContext,
} from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(request: NextRequest) {
  const db = getDb();
  const clock = new SystemClock();
  return handleTutorMessagePost(request, {
    auth: workosAuthAdapter,
    db,
    model: getRuntimeLithosAiAdapter(),
    clock,
    hasActiveTestAttempt: (learnerId) => hasActiveTestAttempt(db, learnerId),
    hasActiveMockExam: (learnerId) =>
      hasActiveMockExamSession(db, learnerId, clock, getRuntimeMockExamCatalog()),
    resolveLessonContext: resolveLessonTutorContext,
    resolveTestDebriefContext: (learnerId, attemptId) =>
      resolveTestDebriefTutorContext(db, clock, learnerId, attemptId),
    resolveMockDebriefContext: (learnerId, mockSessionId) =>
      resolveMockDebriefTutorContext(db, clock, learnerId, mockSessionId),
    resolveDrillDebriefContext: (learnerId, drillId, itemId) =>
      resolveDrillDebriefTutorContext(db, clock, learnerId, drillId, itemId),
    ragRetriever: createRuntimeRagRetriever(db),
    searchPort: getRuntimeParallelSearchAdapter(),
    searchBreaker: getSharedParallelBreaker(),
    enqueueExtraction: getRuntimeExtractionEnqueuer(),
    quotaConfig: parseQuotaConfig(process.env),
    onAlertCheckNeeded: async () => {
      await evaluateAndDispatchOpsAlerts({
        db,
        pool: getPool(),
        quotaConfig: parseQuotaConfig(process.env),
      });
    },
  });
}
