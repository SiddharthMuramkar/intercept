import { NextResponse } from "next/server";
import type { Pool } from "pg";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import { parseQuotaConfig } from "@/core/quotas/config";
import type { QuotaConfig } from "@/core/quotas/types";
import {
  computeLithosAiCostMicroUsd,
  LITHOSAI_MIN_MAX_COMPLETION_TOKENS,
} from "@/core/tutor/constants";
import { LithosAiError } from "@/core/tutor/errors";
import type { AppDb } from "@/db/client";
import {
  getPublicGlobalAiStatus,
  recordGlobalAiSpend,
  resetCircuitBreaker,
} from "@/db/repositories/quotas";
import { getRuntimeLogger } from "@/lib/observability/logger";
import {
  type DiskUsageInfo,
  loadOpsDashboardPayload,
  type TeiHealthCheckResult,
} from "@/lib/observability/ops-monitor";
import { requireOperator } from "./admin-breakers-handler";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const PROBE_SCHEMA: Record<string, unknown> = {
  type: "object",
  additionalProperties: false,
  properties: {
    ok: { type: "boolean" },
  },
  required: ["ok"],
};

export interface AdminOpsHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly pool: Pool;
  readonly clock?: Clock;
  readonly quotaConfig?: QuotaConfig;
  readonly checkTeiHealth?: () => Promise<TeiHealthCheckResult>;
  readonly getDiskUsage?: () => Promise<DiskUsageInfo>;
  readonly probeModel?: TutorModelPort;
  readonly onAlertCheckNeeded?: () => Promise<void> | void;
}

/** `GET /api/admin/ops` — strictly operator-gated live operations overview. */
export async function handleAdminOpsGet(deps: AdminOpsHandlerDeps): Promise<NextResponse> {
  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const op = await requireOperator({
    auth: deps.auth,
    db: deps.db,
    clock,
    quotaConfig,
  });
  if (!op.ok) return op.response;

  const payload = await loadOpsDashboardPayload({
    db: deps.db,
    pool: deps.pool,
    quotaConfig,
    now: clock.now(),
    checkTeiHealth: deps.checkTeiHealth,
    getDiskUsage: deps.getDiskUsage,
  });

  return NextResponse.json(payload, { status: 200, headers: NO_STORE });
}

/**
 * `POST /api/admin/ops/test-and-resume` — executes a minimal live LithosAI probe
 * (0 retries) and resets the `lithosai_billing_402` latch ONLY if the probe succeeds.
 */
export async function handleAdminOpsTestAndResumePost(
  deps: AdminOpsHandlerDeps,
): Promise<NextResponse> {
  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const op = await requireOperator({
    auth: deps.auth,
    db: deps.db,
    clock,
    quotaConfig,
  });
  if (!op.ok) return op.response;

  if (!deps.probeModel) {
    return NextResponse.json(
      {
        resumed: false,
        error: "probe_unconfigured",
        message: "LithosAI probe adapter is not configured.",
      },
      { status: 503, headers: NO_STORE },
    );
  }

  const logger = getRuntimeLogger();

  try {
    const result = await deps.probeModel.completeJson({
      messages: [{ role: "user", content: 'Health probe: return JSON {"ok":true}.' }],
      maxCompletionTokens: LITHOSAI_MIN_MAX_COMPLETION_TOKENS,
      responseFormat: {
        type: "json_schema",
        json_schema: {
          name: "billing_probe",
          strict: true,
          schema: PROBE_SCHEMA,
        },
      },
      telemetry: {
        purpose: "billing_probe",
        turnIndex: null,
      },
    });

    if (result.usage) {
      await recordGlobalAiSpend(deps.db, {
        provider: "lithosai",
        costMicroUsd: computeLithosAiCostMicroUsd(result.usage),
        config: quotaConfig,
        now: clock.now(),
      }).catch(() => undefined);
    }

    const breaker = await resetCircuitBreaker(deps.db, {
      breakerKey: "lithosai_billing_402",
      operatorWorkosUserId: op.workosUserId,
      now: clock.now(),
    });
    await Promise.resolve(deps.onAlertCheckNeeded?.()).catch(() => undefined);
    const aiStatus = await getPublicGlobalAiStatus(deps.db, quotaConfig, clock.now());

    logger.info("LithosAI Test & Resume probe succeeded; billing latch cleared", {
      httpStatus: result.httpStatus,
      ttltMs: result.ttltMs,
    });

    return NextResponse.json(
      {
        resumed: true,
        probe: {
          ok: true,
          httpStatus: result.httpStatus,
          ttltMs: result.ttltMs,
        },
        breaker,
        aiStatus,
      },
      { status: 200, headers: NO_STORE },
    );
  } catch (error) {
    const kind = error instanceof LithosAiError ? error.kind : "connection_error";
    const httpStatus = error instanceof LithosAiError ? error.httpStatus : null;
    const message =
      error instanceof LithosAiError
        ? error.kind === "insufficient_quota"
          ? "Probe failed with HTTP 402 (insufficient account credit). Latch remains open."
          : error.kind === "unauthorized"
            ? "Probe failed with HTTP 401 (unauthorized). Check LITHOSAI_API_KEY. Latch remains open."
            : `Probe failed (${error.kind}${httpStatus ? ` HTTP ${httpStatus}` : ""}). Latch remains open.`
        : "Probe failed due to a connection error. Latch remains open.";

    logger.warn("LithosAI Test & Resume probe failed; keeping billing latch open", {
      kind,
      httpStatus,
    });

    const aiStatus = await getPublicGlobalAiStatus(deps.db, quotaConfig, clock.now());
    return NextResponse.json(
      {
        resumed: false,
        error: "probe_failed",
        message,
        probe: {
          ok: false,
          kind,
          httpStatus,
        },
        aiStatus,
      },
      { status: 502, headers: NO_STORE },
    );
  }
}
