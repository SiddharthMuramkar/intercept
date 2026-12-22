import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMockExamSessionGet } from "@/lib/api/mock-exams-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  return handleMockExamSessionGet(sessionId, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getRuntimeMockExamCatalog(),
    clock: new SystemClock(),
  });
}
