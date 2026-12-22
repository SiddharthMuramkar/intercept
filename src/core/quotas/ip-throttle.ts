import { type Clock, SystemClock } from "@/core/ports/clock";
import {
  DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES,
  DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE,
  UNAUTH_IP_WINDOW_MS,
} from "./config";

interface IpBucket {
  count: number;
  resetAtMs: number;
}

export interface IpRateLimitResult {
  readonly allowed: boolean;
  readonly remaining: number;
  readonly retryAfterSeconds: number;
}

export interface BoundedIpRateLimiterOptions {
  readonly limit?: number;
  readonly windowMs?: number;
  readonly maxEntries?: number;
  readonly clock?: Clock;
}

/**
 * O(1) bounded-memory LRU fixed-window rate limiter (zero Redis).
 * Uses JS Map insertion order: accessing/updating a key moves it to the MRU tail;
 * inserting beyond `maxEntries` evicts the LRU head strictly.
 */
export class BoundedIpRateLimiter {
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly clock: Clock;
  private readonly buckets = new Map<string, IpBucket>();

  constructor(options: BoundedIpRateLimiterOptions = {}) {
    this.limit = Math.max(1, options.limit ?? DEFAULT_UNAUTH_IP_RATE_LIMIT_PER_MINUTE);
    this.windowMs = Math.max(1_000, options.windowMs ?? UNAUTH_IP_WINDOW_MS);
    this.maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_UNAUTH_IP_LRU_MAX_ENTRIES);
    this.clock = options.clock ?? new SystemClock();
  }

  get size(): number {
    return this.buckets.size;
  }

  has(ip: string): boolean {
    return this.buckets.has(ip);
  }

  consume(rawIp: string): IpRateLimitResult {
    const ip = rawIp.trim().slice(0, 128) || "unknown";
    const nowMs = this.clock.now().getTime();
    const existing = this.buckets.get(ip);

    if (existing) {
      // Refresh LRU recency position.
      this.buckets.delete(ip);
      if (existing.resetAtMs > nowMs) {
        if (existing.count >= this.limit) {
          this.buckets.set(ip, existing);
          return {
            allowed: false,
            remaining: 0,
            retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1_000)),
          };
        }
        const updated: IpBucket = {
          count: existing.count + 1,
          resetAtMs: existing.resetAtMs,
        };
        this.buckets.set(ip, updated);
        return {
          allowed: true,
          remaining: Math.max(0, this.limit - updated.count),
          retryAfterSeconds: 0,
        };
      }
    }

    if (this.buckets.size >= this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) {
        this.buckets.delete(oldestKey);
      }
    }

    const fresh: IpBucket = {
      count: 1,
      resetAtMs: nowMs + this.windowMs,
    };
    this.buckets.set(ip, fresh);
    return {
      allowed: true,
      remaining: Math.max(0, this.limit - 1),
      retryAfterSeconds: 0,
    };
  }

  clear(): void {
    this.buckets.clear();
  }
}

/**
 * Extracts client IP from Caddy-sanitized headers (`deploy/Caddyfile` strips spoofed
 * client `X-Forwarded-For` values by default when `trusted_proxies` is unset, writing
 * the real TCP peer). Taking the rightmost non-empty hop stays safe even if an explicit
 * trusted proxy is later enabled ahead of Caddy.
 */
export function extractClientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff
      .split(",")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    const rightmost = parts[parts.length - 1];
    if (rightmost) {
      return rightmost.slice(0, 128);
    }
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp.slice(0, 128);
  }
  return "unknown";
}

export function isHealthCheckPath(pathname: string): boolean {
  return pathname === "/api/health" || pathname.startsWith("/api/health/");
}
