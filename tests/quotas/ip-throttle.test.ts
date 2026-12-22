import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { VirtualClock } from "@/core/ports/clock";
import {
  BoundedIpRateLimiter,
  extractClientIpFromHeaders,
  isHealthCheckPath,
} from "@/core/quotas/ip-throttle";
import { checkUnauthIpThrottle, resetProxyThrottleForTests } from "@/lib/quotas/proxy-throttle";

describe("bounded 10K-IP LRU unauthenticated throttle", () => {
  it("allows 30 req/min/IP, returns 429 Retry-After on 31st, isolates IPs, and resets after 60s", () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const limiter = new BoundedIpRateLimiter({
      limit: 30,
      windowMs: 60_000,
      maxEntries: 10_000,
      clock,
    });

    for (let i = 1; i <= 30; i += 1) {
      const res = limiter.consume("203.0.113.10");
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(30 - i);
    }

    const blocked = limiter.consume("203.0.113.10");
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Separate IP has an independent bucket.
    const otherIp = limiter.consume("203.0.113.11");
    expect(otherIp.allowed).toBe(true);
    expect(otherIp.remaining).toBe(29);

    // After 60 seconds, bucket resets cleanly.
    clock.advanceMs(60_000);
    const afterReset = limiter.consume("203.0.113.10");
    expect(afterReset.allowed).toBe(true);
    expect(afterReset.remaining).toBe(29);
  });

  it("enforces bounded LRU eviction at maxEntries while keeping recently active IPs", () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const limiter = new BoundedIpRateLimiter({
      limit: 2,
      windowMs: 60_000,
      maxEntries: 3,
      clock,
    });

    limiter.consume("ip-1"); // oldest
    limiter.consume("ip-1"); // exhausted (2/2)
    limiter.consume("ip-2");
    limiter.consume("ip-3");
    // Touch ip-1 so ip-2 becomes least recently used.
    expect(limiter.consume("ip-1").allowed).toBe(false);

    // Inserting ip-4 must evict ip-2 (LRU), NOT ip-1!
    limiter.consume("ip-4");
    expect(limiter.size).toBe(3);
    expect(limiter.has("ip-2")).toBe(false);
    expect(limiter.has("ip-1")).toBe(true);
    expect(limiter.has("ip-3")).toBe(true);
    expect(limiter.has("ip-4")).toBe(true);
  });

  it("scales strictly bounded at 10,000 entries under high unique-IP churn", () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const limiter = new BoundedIpRateLimiter({
      limit: 30,
      windowMs: 60_000,
      maxEntries: 10_000,
      clock,
    });

    for (let i = 0; i < 10_500; i += 1) {
      limiter.consume(`10.${(i >> 8) & 255}.${i & 255}.1`);
    }
    expect(limiter.size).toBe(10_000);
    expect(limiter.has("10.0.0.1")).toBe(false);
    expect(limiter.has(`10.${(10_499 >> 8) & 255}.${10_499 & 255}.1`)).toBe(true);
  });

  it("extracts Caddy-sanitized X-Forwarded-For rightmost trusted hop with safe fallbacks", () => {
    expect(extractClientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.5" }))).toBe(
      "203.0.113.5",
    );
    expect(
      extractClientIpFromHeaders(new Headers({ "x-forwarded-for": "198.51.100.99, 203.0.113.5 " })),
    ).toBe("203.0.113.5");
    expect(extractClientIpFromHeaders(new Headers({ "x-real-ip": "192.0.2.7" }))).toBe("192.0.2.7");
    expect(extractClientIpFromHeaders(new Headers())).toBe("unknown");
  });

  it("identifies /api/health and /api/health/* as exempt from throttling", () => {
    expect(isHealthCheckPath("/api/health")).toBe(true);
    expect(isHealthCheckPath("/api/health/deep")).toBe(true);
    expect(isHealthCheckPath("/api/healthz")).toBe(false);
    expect(isHealthCheckPath("/api/me")).toBe(false);
  });
});

describe("proxy unauth throttle helper", () => {
  beforeEach(() => {
    resetProxyThrottleForTests();
  });

  it("exempts /api/health and /api/health/deep even after 30 req/min from same IP", () => {
    const env = { NODE_ENV: "production", ALLOW_E2E_AUTH_SEED: "false" };
    for (let i = 0; i < 35; i += 1) {
      const req = new NextRequest("https://intercept.example.com/login", {
        headers: { "x-forwarded-for": "198.51.100.10" },
      });
      const res = checkUnauthIpThrottle(req, env);
      if (i === 30) {
        expect(res?.status).toBe(429);
        expect(Number(res?.headers.get("retry-after"))).toBeGreaterThan(0);
      }
    }

    const healthReq = new NextRequest("https://intercept.example.com/api/health", {
      headers: { "x-forwarded-for": "198.51.100.10" },
    });
    expect(checkUnauthIpThrottle(healthReq, env)).toBeNull();

    const deepReq = new NextRequest("https://intercept.example.com/api/health/deep", {
      headers: { "x-forwarded-for": "198.51.100.10" },
    });
    expect(checkUnauthIpThrottle(deepReq, env)).toBeNull();
  });

  it("exempts /api/test-auth/* only in non-production E2E mode and throttles it in production", () => {
    const devEnv = { NODE_ENV: "development", ALLOW_E2E_AUTH_SEED: "true" };
    for (let i = 0; i < 40; i += 1) {
      const req = new NextRequest("http://127.0.0.1:3000/api/test-auth/seed", {
        method: "POST",
        headers: { "x-forwarded-for": "127.0.0.1" },
      });
      expect(checkUnauthIpThrottle(req, devEnv)).toBeNull();
    }

    resetProxyThrottleForTests();
    const prodEnv = { NODE_ENV: "production", ALLOW_E2E_AUTH_SEED: "false" };
    for (let i = 0; i < 30; i += 1) {
      const req = new NextRequest("https://intercept.example.com/api/test-auth/seed", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.22" },
      });
      expect(checkUnauthIpThrottle(req, prodEnv)).toBeNull();
    }
    const blocked = checkUnauthIpThrottle(
      new NextRequest("https://intercept.example.com/api/test-auth/seed", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.22" },
      }),
      prodEnv,
    );
    expect(blocked?.status).toBe(429);
    expect(blocked?.headers.get("retry-after")).toBeTruthy();
  });
});
