import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleConceptResetPost } from "@/lib/api/memory-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ conceptId: string }> }) {
  const { conceptId } = await context.params;
  return handleConceptResetPost(conceptId, {
    auth: workosAuthAdapter,
    db: getDb(),
    clock: new SystemClock(),
  });
}
