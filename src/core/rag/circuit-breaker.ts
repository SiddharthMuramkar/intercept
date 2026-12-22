/**
 * Deterministic, clock-injected circuit breaker for local TEI (3 failures / 30s)
 * and Parallel live official-docs search (5 failures / 60s).
 */

import { type Clock, SystemClock } from "@/core/ports/clock";

export type CircuitBreakerState = "closed" | "open" | "half_open";

export interface CircuitBreakerOptions {
  readonly failureThreshold: number;
  readonly cooldownMs: number;
  readonly clock?: Clock;
}

export class CircuitBreaker {
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;
  private readonly clock: Clock;

  private consecutiveFailures = 0;
  private openedAtMs: number | null = null;
  private halfOpenProbeInFlight = false;

  constructor(options: CircuitBreakerOptions) {
    this.failureThreshold = Math.max(1, options.failureThreshold);
    this.cooldownMs = Math.max(0, options.cooldownMs);
    this.clock = options.clock ?? new SystemClock();
  }

  getState(): CircuitBreakerState {
    if (this.openedAtMs === null) {
      return "closed";
    }
    const elapsed = this.clock.now().getTime() - this.openedAtMs;
    return elapsed >= this.cooldownMs ? "half_open" : "open";
  }

  getConsecutiveFailures(): number {
    return this.consecutiveFailures;
  }

  canAttempt(): boolean {
    const state = this.getState();
    if (state === "closed") {
      return true;
    }
    if (state === "open") {
      return false;
    }
    return !this.halfOpenProbeInFlight;
  }

  beginHalfOpenProbeIfNeeded(): void {
    if (this.getState() === "half_open") {
      this.halfOpenProbeInFlight = true;
    }
  }

  recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.openedAtMs = null;
    this.halfOpenProbeInFlight = false;
  }

  recordFailure(): void {
    this.halfOpenProbeInFlight = false;
    this.consecutiveFailures += 1;
    if (this.openedAtMs !== null || this.consecutiveFailures >= this.failureThreshold) {
      this.openedAtMs = this.clock.now().getTime();
    }
  }
}
