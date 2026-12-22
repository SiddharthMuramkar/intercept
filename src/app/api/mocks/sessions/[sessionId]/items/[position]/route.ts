import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMockExamItemGet, handleMockExamItemPatch } from "@/lib/api/mock-exams-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ sessionId: string; position: string }> },
) {
  const { sessionId, position } = await context.params;
  return handleMockExamItemGet(sessionId, position, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getRuntimeMockExamCatalog(),
    clock: new SystemClock(),
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ sessionId: string; position: string }> },
) {
  const { sessionId, position } = await context.params;
  return handleMockExamItemPatch(request, sessionId, position, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getRuntimeMockExamCatalog(),
    clock: new SystemClock(),
  });
}
