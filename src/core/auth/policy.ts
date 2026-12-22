import type { AuthenticatedIdentity, VerifiedSessionResult } from "../ports/auth";

export type RouteAccessDecision =
  | { decision: "allow" }
  | { decision: "redirect_signin" }
  | { decision: "redirect_verify_email"; location: "/auth/verify-email" }
  | {
      decision: "json_error";
      status: 401;
      code: "unauthenticated" | "email_verification_required";
      message: string;
    };

const PUBLIC_EXACT_PATHS = new Set<string>([
  "/api/health",
  "/login",
  "/callback",
  "/logout",
  "/auth/verify-email",
  "/auth/suspended",
]);

const PUBLIC_PREFIX_PATHS = ["/api/test-auth/", "/api/auth/"];

export function isApiPath(pathname: string): boolean {
  return pathname === "/api" || pathname.startsWith("/api/");
}

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }
  return PUBLIC_PREFIX_PATHS.some((prefix) => pathname.startsWith(prefix));
}

export function validateVerifiedIdentity(
  identity: AuthenticatedIdentity | null,
): VerifiedSessionResult {
  if (!identity) {
    return {
      ok: false,
      code: "unauthenticated",
      status: 401,
    };
  }
  if (!identity.emailVerified) {
    return {
      ok: false,
      code: "email_verification_required",
      status: 401,
    };
  }
  return {
    ok: true,
    identity,
  };
}

export function evaluateRouteAccess(
  pathname: string,
  identity: AuthenticatedIdentity | null,
): RouteAccessDecision {
  if (isPublicPath(pathname)) {
    return { decision: "allow" };
  }

  const verification = validateVerifiedIdentity(identity);
  if (verification.ok) {
    return { decision: "allow" };
  }

  if (isApiPath(pathname)) {
    if (verification.code === "email_verification_required") {
      return {
        decision: "json_error",
        status: 401,
        code: "email_verification_required",
        message: "A verified email address is required before accessing Intercept.",
      };
    }
    return {
      decision: "json_error",
      status: 401,
      code: "unauthenticated",
      message: "Authentication is required to access this endpoint.",
    };
  }

  if (verification.code === "email_verification_required") {
    return {
      decision: "redirect_verify_email",
      location: "/auth/verify-email",
    };
  }

  return { decision: "redirect_signin" };
}
