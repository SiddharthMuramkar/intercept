import "server-only";
import { withAuth, getSignInUrl as workosGetSignInUrl } from "@workos-inc/authkit-nextjs";
import { cookies } from "next/headers";
import { isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import type { AuthenticatedIdentity, AuthPort } from "@/core/ports/auth";
import { getWorkosRedirectUri } from "./config";
import { E2E_SESSION_COOKIE_NAME, verifyE2ESessionCookie } from "./e2e-session";

export class WorkOSAuthAdapter implements AuthPort {
  async getAuthenticatedIdentity(): Promise<AuthenticatedIdentity | null> {
    if (process.env.NODE_ENV !== "production" && isE2EAuthSeedEnabled(process.env)) {
      const cookieStore = await cookies();
      const e2eToken = cookieStore.get(E2E_SESSION_COOKIE_NAME)?.value;
      const e2eIdentity = verifyE2ESessionCookie(e2eToken, process.env);
      if (e2eIdentity) {
        return e2eIdentity;
      }
    }

    const session = await withAuth();
    if (!session.user) {
      return null;
    }

    return {
      workosUserId: session.user.id,
      email: session.user.email,
      emailVerified: session.user.emailVerified === true,
      sessionId: session.sessionId,
    };
  }

  async getSignInUrl(returnPathname?: string): Promise<string> {
    return workosGetSignInUrl({
      redirectUri: getWorkosRedirectUri(),
      returnTo: returnPathname,
    });
  }
}

export const workosAuthAdapter = new WorkOSAuthAdapter();
