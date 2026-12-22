import { getDb } from "@/db/client";
import { handleRoadmapGet } from "@/lib/api/roadmap-handler";
import { workosAuthAdapter } from "@/lib/auth/workos-adapter";

export const dynamic = "force-dynamic";

export async function GET() {
  return handleRoadmapGet({
    auth: workosAuthAdapter,
    db: getDb(),
  });
}
