/**
 * Framework-free domain types for per-Learner quotas, active-stream leases,
 * global daily USD spend circuit breakers, and operator bypass (ADR-0010).
 */

export const BREAKER_KEYS = [
  "global_ai_daily",
  "lithosai_billing_402",
  "tutor_manual_pause",
  "parallel_upstream",
  "tei_local",
] as const;
export type BreakerKey = (typeof BREAKER_KEYS)[number];

export const RESETTABLE_BREAKER_KEYS = [
  "global_ai_daily",
  "lithosai_billing_402",
  "tutor_manual_pause",
] as const;
export type ResettableBreakerKey = (typeof RESETTABLE_BREAKER_KEYS)[number];

export const BREAKER_STATES = ["closed", "soft_shed", "open", "half_open"] as const;
export type BreakerState = (typeof BREAKER_STATES)[number];

export type GlobalBudgetState = "closed" | "soft_shed" | "open";

export interface QuotaConfig {
  readonly globalDailyAiBudgetUsd: number;
  readonly tutorBurstLimit5m: number;
  readonly tutorDailyLimit: number;
  readonly parallelDailyLimit: number;
  readonly extractionDailyLimit: number;
  readonly streamHeartbeatSeconds: number;
  readonly streamLeaseTtlSeconds: number;
  readonly unauthIpRateLimitPerMinute: number;
  readonly unauthIpLruMaxEntries: number;
  readonly adminWorkosUserIds: ReadonlySet<string>;
}

export interface BreakerSnapshot {
  readonly breakerKey: BreakerKey;
  readonly state: BreakerState;
  readonly openedAt: string | null;
  readonly cooldownUntil: string | null;
  readonly failureCount: number;
  readonly meta: Readonly<Record<string, unknown>>;
  readonly updatedAt: string;
}

export interface GlobalAiStatusSummary {
  readonly state: "ok" | "soft_shed" | "paused";
  readonly reason:
    | "budget_soft_shed"
    | "budget_exhausted"
    | "billing_paused"
    | "manual_pause"
    | null;
  readonly resetAtIso: string | null;
  readonly retryAfterSeconds: number | null;
}

export type TutorRejectionCode =
  | "global_ai_budget_exhausted"
  | "lithosai_billing_latched"
  | "tutor_manual_pause"
  | "active_stream_exists"
  | "tutor_burst_limit_exceeded"
  | "tutor_daily_limit_exceeded";

export type TutorAdmissionResult =
  | {
      readonly allowed: true;
      readonly streamId: string;
      readonly requestId: string;
      readonly utcDate: string;
      readonly bypassedCaps: boolean;
      readonly softShed: boolean;
      readonly heartbeatSeconds: number;
      readonly leaseTtlSeconds: number;
      readonly remainingBurstTurns: number | null;
      readonly remainingDailyTurns: number | null;
    }
  | {
      readonly allowed: false;
      readonly code: TutorRejectionCode;
      readonly httpStatus: 409 | 429 | 503;
      readonly retryAfterSeconds: number;
      readonly resetAtIso: string | null;
      readonly message: string;
    };

export type ParallelAdmissionResult =
  | {
      readonly allowed: true;
      readonly utcDate: string;
      readonly bypassedCaps: boolean;
      readonly callsUsedToday: number | null;
    }
  | {
      readonly allowed: false;
      readonly reason:
        | "daily_quota_exceeded"
        | "global_ai_budget_exhausted"
        | "lithosai_billing_latched";
      readonly resetAtIso: string | null;
      readonly message: string;
    };

export type ExtractionAdmissionResult =
  | {
      readonly allowed: true;
      readonly utcDate: string;
      readonly bypassedCaps: boolean;
    }
  | {
      readonly allowed: false;
      readonly reason:
        | "daily_quota_exceeded"
        | "global_ai_soft_shed"
        | "global_ai_budget_exhausted"
        | "lithosai_billing_latched";
      readonly defer: boolean;
    };

export interface AiStatusBannerModel {
  readonly tone: "info" | "degraded";
  readonly code: string;
  readonly message: string;
  readonly retryable: boolean;
}
