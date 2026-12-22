import { getDb } from "@/db/client";
import { handleMeGet } from "@/lib/api/me-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleMeGet({
    auth: workosAuthAdapter,
    db: getDb(),
  });
}
