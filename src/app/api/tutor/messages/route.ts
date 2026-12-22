import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleTutorMessagePost } from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeExtractionEnqueuer } from "@/lib/memory/pgboss-producer";
import {
  createRuntimeRagRetriever,
  getRuntimeParallelSearchAdapter,
  getSharedParallelBreaker,
} from "@/lib/rag/runtime";
import {
  getRuntimeLithosAiAdapter,
  resolveDrillDebriefTutorContext,
  resolveLessonTutorContext,
  resolveTestDebriefTutorContext,
} from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const db = getDb();
  const clock = new SystemClock();
  return handleTutorMessagePost(request, {
    auth: workosAuthAdapter,
    db,
    model: getRuntimeLithosAiAdapter(),
    clock,
    hasActiveTestAttempt: (learnerId) => hasActiveTestAttempt(db, learnerId),
    resolveLessonContext: resolveLessonTutorContext,
    resolveTestDebriefContext: (learnerId, attemptId) =>
      resolveTestDebriefTutorContext(db, clock, learnerId, attemptId),
    resolveDrillDebriefContext: (learnerId, drillId, itemId) =>
      resolveDrillDebriefTutorContext(db, clock, learnerId, drillId, itemId),
    ragRetriever: createRuntimeRagRetriever(db),
    searchPort: getRuntimeParallelSearchAdapter(),
    searchBreaker: getSharedParallelBreaker(),
    enqueueExtraction: getRuntimeExtractionEnqueuer(),
  });
}
