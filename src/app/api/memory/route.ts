import { SystemClock } from "@/core/ports/clock";
import { getDb } from "@/db/client";
import { handleMemoryGet } from "@/lib/api/memory-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleMemoryGet({
    auth: workosAuthAdapter,
    db: getDb(),
    clock: new SystemClock(),
  });
}
