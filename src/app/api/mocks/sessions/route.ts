import type { NextRequest } from "next/server";
import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMockExamSessionStart } from "@/lib/api/mock-exams-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";
import { getRuntimeMockExamCatalog } from "@/lib/mock-exam/runtime-catalog";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleMockExamSessionStart(request, {
    auth: workosAuthAdapter,
    db: getDb(),
    catalog: getRuntimeMockExamCatalog(),
    clock: new SystemClock(),
  });
}
