import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import { getDb } from "@/db/client";
import { handleTutorSessionGet } from "@/lib/api/tutor-handler";
import { hasActiveTestAttempt } from "@/lib/assessment/test-service";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";
import { hasActiveMockExamSession } from "@/lib/mock-exam/service";
import {
  getRuntimeLithosAiAdapter,
  resolveDrillDebriefTutorContext,
  resolveLessonTutorContext,
  resolveMockDebriefTutorContext,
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
    hasActiveMockExam: (learnerId) =>
      hasActiveMockExamSession(db, learnerId, clock, getRuntimeMockExamCatalog()),
    resolveLessonContext: resolveLessonTutorContext,
    resolveTestDebriefContext: (learnerId, attemptId) =>
      resolveTestDebriefTutorContext(db, clock, learnerId, attemptId),
    resolveMockDebriefContext: (learnerId, mockSessionId) =>
      resolveMockDebriefTutorContext(db, clock, learnerId, mockSessionId),
    resolveDrillDebriefContext: (learnerId, drillId, itemId) =>
      resolveDrillDebriefTutorContext(db, clock, learnerId, drillId, itemId),
    quotaConfig: parseQuotaConfig(process.env),
  });
}
