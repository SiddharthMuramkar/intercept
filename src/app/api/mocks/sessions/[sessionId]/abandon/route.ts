import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMockExamSubmit } from "@/lib/api/mock-exams-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await context.params;
  return handleMockExamSubmit(sessionId, "abandon", {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getRuntimeMockExamCatalog(),
    clock: new SystemClock(),
  });
}
