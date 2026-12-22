import { type NextRequest, NextResponse } from "next/server";
import { isE2EAuthSeedEnabled } from "@/core/auth/e2e-seed-guard";
import { parseQuotaConfig, UNAUTH_IP_WINDOW_MS } from "@/core/quotas/config";
import {
  BoundedIpRateLimiter,
  extractClientIpFromHeaders,
  isHealthCheckPath,
} from "@/core/quotas/ip-throttle";

interface CachedLimiter {
  limit: number;
  maxEntries: number;
  limiter: BoundedIpRateLimiter;
}

let cachedLimiter: CachedLimiter | null = null;

function getSharedLimiter(env: Readonly<Record<string, string | undefined>>): BoundedIpRateLimiter {
  const config = parseQuotaConfig(env);
  if (
    cachedLimiter &&
    cachedLimiter.limit === config.unauthIpRateLimitPerMinute &&
    cachedLimiter.maxEntries === config.unauthIpLruMaxEntries
  ) {
    return cachedLimiter.limiter;
  }
  const limiter = new BoundedIpRateLimiter({
    limit: config.unauthIpRateLimitPerMinute,
    windowMs: UNAUTH_IP_WINDOW_MS,
    maxEntries: config.unauthIpLruMaxEntries,
  });
  cachedLimiter = {
    limit: config.unauthIpRateLimitPerMinute,
    maxEntries: config.unauthIpLruMaxEntries,
    limiter,
  };
  return limiter;
}

export function resetProxyThrottleForTests(): void {
  cachedLimiter = null;
}

/**
 * Checks unauthenticated IP rate limit (`30 req/min/IP` bounded `10K`-IP LRU).
 * Returns a `429` JSON `NextResponse` with `Retry-After` when throttled, or `null` to allow.
 * Always exempts `/api/health` (and `/api/health/*`). Exempts `/api/test-auth/*` strictly
 * when non-production E2E auth seeding is enabled.
 */
export function checkUnauthIpThrottle(
  request: NextRequest,
  env: Readonly<Record<string, string | undefined>> = process.env,
): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (isHealthCheckPath(pathname)) {
    return null;
  }
  if (
    pathname.startsWith("/api/test-auth/") &&
    env.NODE_ENV !== "production" &&
    isE2EAuthSeedEnabled(env)
  ) {
    return null;
  }

  const clientIp = extractClientIpFromHeaders(request.headers);
  const result = getSharedLimiter(env).consume(clientIp);
  if (result.allowed) {
    return null;
  }

  return NextResponse.json(
    {
      error: "rate_limited",
      message: "Too many requests from this network. Please wait a moment and try again.",
      retryAfterSeconds: result.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "Cache-Control": "no-store",
      },
    },
  );
}
