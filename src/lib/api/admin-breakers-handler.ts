import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import { isOperatorWorkosUserId, parseQuotaConfig } from "@/core/quotas/config";
import { type QuotaConfig, RESETTABLE_BREAKER_KEYS } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  getPublicGlobalAiStatus,
  listCircuitBreakers,
  resetCircuitBreaker,
} from "@/db/repositories/quotas";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";

const NO_STORE = { "Cache-Control": "no-store" } as const;

const ResetBreakerBodySchema = z
  .object({
    breakerKey: z.enum(RESETTABLE_BREAKER_KEYS),
    overrideCurrentUtcDay: z.boolean().optional(),
  })
  .strict();

export interface AdminBreakersHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly clock?: Clock;
  readonly quotaConfig?: QuotaConfig;
}

export async function requireOperator(deps: AdminBreakersHandlerDeps) {
  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const resolved = await resolveVerifiedLearner(deps.auth, deps.db, clock);
  if (!resolved.ok) {
    return {
      ok: false as const,
      response: NextResponse.json(
        {
          error: resolved.code,
          message:
            resolved.code === "email_verification_required"
              ? "A verified email address is required before accessing Intercept."
              : resolved.code === "learner_suspended"
                ? "This Learner record is currently suspended."
                : "Authentication is required to access this endpoint.",
        },
        { status: resolved.status, headers: NO_STORE },
      ),
    };
  }

  if (!isOperatorWorkosUserId(resolved.identity.workosUserId, quotaConfig)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "forbidden", message: "Operator access is required." },
        { status: 403, headers: NO_STORE },
      ),
    };
  }

  return {
    ok: true as const,
    workosUserId: resolved.identity.workosUserId,
    clock,
    quotaConfig,
  };
}

/** `GET /api/admin/circuit-breakers` — operator-only breaker status view. */
export async function handleAdminBreakersGet(
  deps: AdminBreakersHandlerDeps,
): Promise<NextResponse> {
  const auth = await requireOperator(deps);
  if (!auth.ok) return auth.response;

  const [breakers, aiStatus] = await Promise.all([
    listCircuitBreakers(deps.db),
    getPublicGlobalAiStatus(deps.db, auth.quotaConfig, auth.clock.now()),
  ]);

  return NextResponse.json({ aiStatus, breakers }, { status: 200, headers: NO_STORE });
}

/** `POST /api/admin/circuit-breakers/reset` — operator-only reset / UTC-day override. */
export async function handleAdminBreakerResetPost(
  request: NextRequest,
  deps: AdminBreakersHandlerDeps,
): Promise<NextResponse> {
  const auth = await requireOperator(deps);
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    rawBody = undefined;
  }

  const parsed = ResetBreakerBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "invalid_request",
        message:
          "Expected breakerKey in ('global_ai_daily', 'lithosai_billing_402', 'tutor_manual_pause').",
      },
      { status: 400, headers: NO_STORE },
    );
  }

  const breaker = await resetCircuitBreaker(deps.db, {
    breakerKey: parsed.data.breakerKey,
    operatorWorkosUserId: auth.workosUserId,
    now: auth.clock.now(),
    overrideCurrentUtcDay: parsed.data.overrideCurrentUtcDay,
  });
  const aiStatus = await getPublicGlobalAiStatus(deps.db, auth.quotaConfig, auth.clock.now());

  return NextResponse.json({ breaker, aiStatus }, { status: 200, headers: NO_STORE });
}
