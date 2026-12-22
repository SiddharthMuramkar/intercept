import { authkit, handleAuthkitHeaders, partitionAuthkitHeaders } from "@workos-inc/authkit-nextjs";
import { type NextRequest, NextResponse } from "next/server";
import { isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import { evaluateRouteAccess, isPublicPath } from "@/core/auth/policy";
import type { AuthenticatedIdentity } from "@/core/ports/auth";
import { isHealthCheckPath } from "@/core/quotas/ip-throttle";
import { getWorkosRedirectUri } from "@/lib/auth/config";
import { E2E_SESSION_COOKIE_NAME, verifyE2ESessionCookie } from "@/lib/auth/e2e-session";
import { checkUnauthIpThrottle } from "@/lib/quotas/proxy-throttle";

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;

  // Public liveness and Bearer-authenticated deep health probes bypass session enforcement
  // and IP throttling. Cookie-authenticated /api/health/deep still skips IP throttling while
  // passing through AuthKit so `withAuth()` works for WorkOS operator sessions.
  const isHealth = isHealthCheckPath(pathname);
  if (pathname === "/api/health" || (isHealth && request.headers.has("authorization"))) {
    return NextResponse.next();
  }

  // Vercel Cron endpoints enforce constant-time Bearer CRON_SECRET inside the route handler
  // and must never redirect to WorkOS HTML login pages.
  if (pathname.startsWith("/api/cron/")) {
    if (!request.headers.has("authorization")) {
      const throttled = checkUnauthIpThrottle(request);
      if (throttled) return throttled;
    }
    return NextResponse.next();
  }

  // Non-production E2E auth cookie seeder (compile-time and runtime hard-disabled in production).
  if (process.env.NODE_ENV !== "production" && isE2EAuthSeedEnabled(process.env)) {
    const e2eCookie = request.cookies.get(E2E_SESSION_COOKIE_NAME)?.value;
    const e2eIdentity = verifyE2ESessionCookie(e2eCookie, process.env);
    if (e2eIdentity) {
      const access = evaluateRouteAccess(pathname, e2eIdentity);
      if (access.decision === "allow") {
        return NextResponse.next();
      }
      if (access.decision === "json_error") {
        return NextResponse.json(
          { error: access.code, message: access.message },
          { status: access.status, headers: { "Cache-Control": "no-store" } },
        );
      }
      if (access.decision === "redirect_verify_email") {
        return NextResponse.redirect(new URL(access.location, request.url), 307);
      }
    }
  }

  // Throttle public auth endpoints & unauthenticated requests lacking a WorkOS session cookie.
  if (isPublicPath(pathname)) {
    if (!isHealth) {
      const throttled = checkUnauthIpThrottle(request);
      if (throttled) return throttled;
    }
    return NextResponse.next();
  }

  const hasWorkosCookie = request.cookies.has("wos-session");
  if (!hasWorkosCookie && !isHealth) {
    const throttled = checkUnauthIpThrottle(request);
    if (throttled) return throttled;
  }

  const redirectUri = getWorkosRedirectUri();
  const { session, headers, authorizationUrl } = await authkit(request, {
    redirectUri,
  });

  // Also throttle invalid/expired/forged session cookies that resolve to no user.
  if (!session.user && hasWorkosCookie && !isHealth) {
    const throttled = checkUnauthIpThrottle(request);
    if (throttled) return throttled;
  }

  const identity: AuthenticatedIdentity | null = session.user
    ? {
        workosUserId: session.user.id,
        email: session.user.email,
        emailVerified: session.user.emailVerified === true,
        sessionId: session.sessionId,
      }
    : null;

  const access = evaluateRouteAccess(pathname, identity);

  if (access.decision === "allow") {
    return handleAuthkitHeaders(request, headers);
  }

  if (access.decision === "json_error") {
    // Never return 302/307 HTML redirects or PKCE cookies on /api/* requests.
    const { responseHeaders } = partitionAuthkitHeaders(request, headers);
    const jsonResponse = NextResponse.json(
      { error: access.code, message: access.message },
      { status: access.status },
    );
    jsonResponse.headers.set("Cache-Control", "no-store");
    const cookieClearingHeaders = responseHeaders
      .getSetCookie()
      .filter((cookie) => cookie.includes("Max-Age=0") && !cookie.includes("wos-auth-verifier"));
    for (const cookieHeader of cookieClearingHeaders) {
      jsonResponse.headers.append("Set-Cookie", cookieHeader);
    }
    return jsonResponse;
  }

  if (access.decision === "redirect_verify_email") {
    return handleAuthkitHeaders(request, headers, {
      redirect: new URL(access.location, request.url),
    });
  }

  return handleAuthkitHeaders(request, headers, {
    redirect: authorizationUrl,
  });
}

// Next.js 16.5 proxy always runs on Node.js runtime; omitting `runtime` is required.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
