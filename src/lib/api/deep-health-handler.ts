import { createHash, timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";
import type { Pool } from "pg";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import { parseQuotaConfig } from "@/core/quotas/config";
import type { QuotaConfig } from "@/core/quotas/types";
import type { AppDb } from "@/db/client";
import {
  collectOpsSnapshot,
  type DiskUsageInfo,
  type TeiHealthCheckResult,
} from "@/lib/observability/ops-monitor";
import { requireOperator } from "./admin-breakers-handler";

const NO_STORE = { "Cache-Control": "no-store" } as const;

function constantTimeTokenMatch(provided: string, expected: string): boolean {
  const cleanProvided = provided.trim();
  const cleanExpected = expected.trim();
  if (cleanExpected.length === 0 || cleanProvided.length === 0) {
    return false;
  }
  // Hash both sides to fixed 32-byte digests so timingSafeEqual never leaks token length.
  const a = createHash("sha256").update(cleanProvided, "utf8").digest();
  const b = createHash("sha256").update(cleanExpected, "utf8").digest();
  return timingSafeEqual(a, b);
}

export interface DeepHealthHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly pool: Pool;
  readonly clock?: Clock;
  readonly quotaConfig?: QuotaConfig;
  readonly opsHealthToken?: string;
  readonly checkTeiHealth?: () => Promise<TeiHealthCheckResult>;
  readonly getDiskUsage?: () => Promise<DiskUsageInfo>;
}

/**
 * `GET /api/health/deep` — gated deep health check (ADR-0010).
 * Accepts either:
 * 1. Constant-time `Authorization: Bearer <OPS_HEALTH_TOKEN>`, OR
 * 2. Authenticated operator session (`ADMIN_WORKOS_USER_IDS`).
 * Returns `200` for `healthy` / `degraded`, `503` for `unhealthy` (Postgres down or disk >95%).
 */
export async function handleDeepHealthGet(
  request: NextRequest,
  deps: DeepHealthHandlerDeps,
): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  let authorized = false;

  if (authHeader !== null && authHeader.trim().length > 0) {
    const expectedToken = (deps.opsHealthToken ?? process.env.OPS_HEALTH_TOKEN ?? "").trim();
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    const providedToken = match?.[1] ?? "";
    if (!providedToken || !constantTimeTokenMatch(providedToken, expectedToken)) {
      return NextResponse.json(
        { error: "unauthorized", message: "Invalid operator health bearer token." },
        { status: 401, headers: NO_STORE },
      );
    }
    authorized = true;
  }

  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);

  if (!authorized) {
    const op = await requireOperator({
      auth: deps.auth,
      db: deps.db,
      clock,
      quotaConfig,
    });
    if (!op.ok) {
      return op.response;
    }
  }

  const snapshot = await collectOpsSnapshot({
    db: deps.db,
    pool: deps.pool,
    quotaConfig,
    now: clock.now(),
    checkTeiHealth: deps.checkTeiHealth,
    getDiskUsage: deps.getDiskUsage,
  });

  const statusCode = snapshot.health.status === "unhealthy" ? 503 : 200;
  return NextResponse.json(snapshot.health, { status: statusCode, headers: NO_STORE });
}
