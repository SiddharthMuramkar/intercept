/**
 * Framework-free domain types for AI call telemetry, deep health, and alerting (ADR-0010).
 */

export const AI_TELEMETRY_PROVIDERS = ["lithosai", "parallel"] as const;
export type AiTelemetryProvider = (typeof AI_TELEMETRY_PROVIDERS)[number];

export const AI_CALL_PURPOSES = [
  "tutor_turn",
  "tutor_tool_step",
  "session_extraction",
  "parallel_search",
  "parallel_extract",
  "billing_probe",
] as const;
export type AiCallPurpose = (typeof AI_CALL_PURPOSES)[number];

export const AI_CALL_OUTCOMES = ["ok", "error", "aborted", "length_truncated"] as const;
export type AiCallOutcome = (typeof AI_CALL_OUTCOMES)[number];

export interface AiCallTelemetryRecordInput {
  readonly provider: AiTelemetryProvider;
  readonly purpose: AiCallPurpose;
  readonly model: string;
  readonly turnIndex: number | null;
  readonly attemptNumber: number;
  readonly outcome: AiCallOutcome;
  readonly httpStatus: number | null;
  readonly errorClass: string | null;
  readonly promptTokens: number;
  readonly cachedTokens: number;
  readonly completionTokens: number;
  readonly reasoningTokens: number;
  readonly costMicroUsd: bigint;
  readonly ttfbMs: number | null;
  readonly ttltMs: number | null;
  readonly occurredAt?: Date;
}

export type SubsystemHealthStatus = "healthy" | "degraded" | "unhealthy";

export interface DeepHealthSubsystem {
  readonly status: SubsystemHealthStatus;
  readonly summary: string;
  readonly details?: Readonly<Record<string, string | number | boolean | null>>;
}

export interface DeepHealthReport {
  readonly status: SubsystemHealthStatus;
  readonly checkedAt: string;
  readonly subsystems: {
    readonly postgres: DeepHealthSubsystem;
    readonly tei: DeepHealthSubsystem;
    readonly pgBoss: DeepHealthSubsystem;
    readonly circuitBreakers: DeepHealthSubsystem;
    readonly dailySpend: DeepHealthSubsystem;
    readonly disk: DeepHealthSubsystem;
  };
}
