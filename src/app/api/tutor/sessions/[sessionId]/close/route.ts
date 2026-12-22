import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleTutorSessionClose } from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeExtractionEnqueuer } from "@/lib/memory/pgboss-producer";
import {
  getRuntimeLithosAiAdapter,
  resolveLessonTutorContext,
  resolveTestDebriefTutorContext,
} from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  const db = getDb();
  const clock = new SystemClock();
  return handleTutorSessionClose(sessionId, {
    auth: workosAuthAdapter,
    db,
    model: getRuntimeLithosAiAdapter(),
    clock,
    hasActiveTestAttempt: (learnerId) => hasActiveTestAttempt(db, learnerId),
    resolveLessonContext: resolveLessonTutorContext,
    resolveTestDebriefContext: (learnerId, attemptId) =>
      resolveTestDebriefTutorContext(db, clock, learnerId, attemptId),
    enqueueExtraction: getRuntimeExtractionEnqueuer(),
  });
}
