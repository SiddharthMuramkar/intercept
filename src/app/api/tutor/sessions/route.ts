import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleTutorSessionGet } from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import {
  getRuntimeLithosAiAdapter,
  resolveDrillDebriefTutorContext,
  resolveLessonTutorContext,
  resolveTestDebriefTutorContext,
} from "@/lib/tutor/runtime";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const db = getDb();
  const clock = new SystemClock();
  return handleTutorSessionGet(request, {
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
  });
}
