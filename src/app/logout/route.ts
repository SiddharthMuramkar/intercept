import { signOut } from "@workos-inc/authkit-nextjs";
import { type NextRequest, NextResponse } from "next/server";
import { isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import {
  getAppUrl,
  getCookieSameSite,
  getWorkosRedirectUri,
  isSecureOriginUrl,
} from "@/lib/auth/config";
import { E2E_SESSION_COOKIE_NAME } from "@/lib/auth/e2e-session";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (
    process.env.NODE_ENV !== "production" &&
    isE2EAuthSeedEnabled(process.env) &&
    request.cookies.has(E2E_SESSION_COOKIE_NAME)
  ) {
    const response = NextResponse.redirect(new URL("/login", getAppUrl()), 307);
    response.cookies.set(E2E_SESSION_COOKIE_NAME, "", {
      httpOnly: true,
      sameSite: getCookieSameSite(),
      secure: isSecureOriginUrl(getWorkosRedirectUri()),
      path: "/",
      maxAge: 0,
    });
    return response;
  }

  await signOut({ returnTo: getAppUrl() });
}
