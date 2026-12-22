import type { NextRequest } from "next/server";
import { handleTestAuthSeedPost } from "@/lib/api/test-auth-handler";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return handleTestAuthSeedPost(request);
}
