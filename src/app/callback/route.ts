import { handleAuth } from "@workos-inc/authkit-nextjs";
import type { NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { resolveOrCreateLearner } from "@/db/rls";
import { getAppUrl } from "@/lib/auth/config";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const handler = handleAuth({
    baseURL: getAppUrl(),
    onSuccess: async ({ user }) => {
      if (user.emailVerified) {
        await resolveOrCreateLearner(getDb(), {
          workosUserId: user.id,
          emailVerifiedAt: new Date(),
        });
      }
    },
  });
  return handler(request);
}
