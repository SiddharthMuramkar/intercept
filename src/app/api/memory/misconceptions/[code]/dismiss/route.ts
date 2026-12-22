import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMisconceptionDismissPost } from "@/lib/api/memory-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function POST(_request: Request, context: { params: Promise<{ code: string }> }) {
  const { code } = await context.params;
  return handleMisconceptionDismissPost(code, {
    auth: workosAuthAdapter,
    db: getDb(),
    clock: new SystemClock(),
  });
}
