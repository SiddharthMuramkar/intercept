import type { AiStatusBannerModel, GlobalAiStatusSummary } from "./types";

const AVAILABILITY_REASSURANCE =
  "Lessons, Widgets, Tests, Scenario Drills, Mock Exams, and Learner Memory remain fully available.";

export function formatWaitDuration(retryAfterSeconds: number | null | undefined): string {
  if (!retryAfterSeconds || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) {
    return "a moment";
  }
  if (retryAfterSeconds < 60) {
    const secs = Math.max(1, Math.ceil(retryAfterSeconds));
    return `${secs} ${secs === 1 ? "second" : "seconds"}`;
  }
  if (retryAfterSeconds < 3_600) {
    const mins = Math.max(1, Math.ceil(retryAfterSeconds / 60));
    return `${mins} ${mins === 1 ? "minute" : "minutes"}`;
  }
  const hours = Math.floor(retryAfterSeconds / 3_600);
  const mins = Math.ceil((retryAfterSeconds % 3_600) / 60);
  if (mins === 0 || mins === 60) {
    const totalHours = mins === 60 ? hours + 1 : hours;
    return `${totalHours} ${totalHours === 1 ? "hour" : "hours"}`;
  }
  return `${hours}h ${mins}m`;
}

export function buildQuotaErrorBanner(
  code: string,
  retryAfterSeconds: number | null | undefined,
): AiStatusBannerModel {
  switch (code) {
    case "active_stream_exists": {
      const wait = formatWaitDuration(retryAfterSeconds ?? 5);
      return {
        tone: "info",
        code,
        message: `Another Tutor response is already streaming for your session. Try again in about ${wait}.`,
        retryable: true,
      };
    }
    case "tutor_burst_limit_exceeded": {
      const wait = formatWaitDuration(retryAfterSeconds);
      return {
        tone: "info",
        code,
        message: `You've sent several messages quickly. Your burst allowance resets in about ${wait}.`,
        retryable: true,
      };
    }
    case "tutor_daily_limit_exceeded": {
      const wait = formatWaitDuration(retryAfterSeconds);
      return {
        tone: "info",
        code,
        message: `You've reached today's Tutor message limit. It resets at 00:00 UTC (in about ${wait}). ${AVAILABILITY_REASSURANCE}`,
        retryable: false,
      };
    }
    case "global_ai_budget_exhausted": {
      const wait = formatWaitDuration(retryAfterSeconds);
      return {
        tone: "degraded",
        code,
        message: `The Tutor is paused for the rest of today's UTC window to stay within daily budget. It resets at 00:00 UTC (in about ${wait}). ${AVAILABILITY_REASSURANCE}`,
        retryable: false,
      };
    }
    case "lithosai_billing_latched":
    case "tutor_unavailable":
      return {
        tone: "degraded",
        code,
        message: `The Tutor is temporarily offline while service capacity is restored. ${AVAILABILITY_REASSURANCE}`,
        retryable: false,
      };
    case "tutor_manual_pause":
      return {
        tone: "degraded",
        code,
        message: `The Tutor is temporarily paused for maintenance. ${AVAILABILITY_REASSURANCE}`,
        retryable: false,
      };
    case "length_truncated_empty":
      return {
        tone: "info",
        code,
        message:
          "The Tutor hit its thinking budget before answering, so this turn was refunded and does not count against your limit. Click Retry for a more focused pass.",
        retryable: true,
      };
    default:
      return {
        tone: "info",
        code,
        message: "The Tutor could not answer right now. Please try again in a moment.",
        retryable: true,
      };
  }
}

export function buildStatusBannerFromGlobalAi(
  status: GlobalAiStatusSummary | null | undefined,
): AiStatusBannerModel | null {
  if (!status || status.state === "ok") {
    return null;
  }
  if (status.reason === "budget_soft_shed") {
    return {
      tone: "info",
      code: "global_ai_soft_shed",
      message:
        "Live Tutor coaching is online; background memory summaries are temporarily paused until 00:00 UTC.",
      retryable: false,
    };
  }
  if (status.reason === "billing_paused") {
    return buildQuotaErrorBanner("lithosai_billing_latched", status.retryAfterSeconds);
  }
  if (status.reason === "manual_pause") {
    return buildQuotaErrorBanner("tutor_manual_pause", status.retryAfterSeconds);
  }
  return buildQuotaErrorBanner("global_ai_budget_exhausted", status.retryAfterSeconds);
}

export function isQuotaOrDegradedCode(code: string): boolean {
  return (
    code === "active_stream_exists" ||
    code === "tutor_burst_limit_exceeded" ||
    code === "tutor_daily_limit_exceeded" ||
    code === "global_ai_budget_exhausted" ||
    code === "lithosai_billing_latched" ||
    code === "tutor_manual_pause" ||
    code === "tutor_unavailable" ||
    code === "length_truncated_empty"
  );
}
