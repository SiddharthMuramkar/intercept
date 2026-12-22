import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import type { AssessmentCatalog } from "@/lib/assessment/catalog";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import {
  DrillError,
  type DrillErrorCode,
  getDrillLauncherMeta,
  getScenarioDrill,
  startScenarioDrill,
  submitDrillItemAnswer,
} from "@/lib/drills/drill-service";

export interface DrillHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly catalog: AssessmentCatalog;
  readonly clock?: Clock;
  readonly newSeed?: () => string;
}

const NO_STORE = { "Cache-Control": "no-store" } as const;
const UuidSchema = z.string().uuid();

const StartDrillBodySchema = z
  .object({
    mode: z.enum(["quick_5", "full_15"]),
    filterScenario: z.enum(["S1", "S2", "S3", "S4", "S5", "S6"]).nullable().optional(),
    filterDomain: z.enum(["D1", "D2", "D3", "D4", "D5"]).nullable().optional(),
    paceTimerEnabled: z.boolean().optional(),
  })
  .strict();

const SubmitDrillItemBodySchema = z
  .object({
    selected: z.enum(["A", "B", "C", "D"]),
    flagged: z.boolean().default(false),
  })
  .strict();

const STATUS_BY_CODE: Record<DrillErrorCode, number> = {
  no_drill_items: 409,
  drill_not_found: 404,
  item_not_in_drill: 404,
  item_already_answered: 409,
  invalid_submission: 422,
};

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function failure(error: string, message: string, status: number): NextResponse {
  return json({ error, message }, status);
}

function drillFailure(error: unknown): NextResponse {
  if (error instanceof DrillError) {
    return failure(error.code, error.message, STATUS_BY_CODE[error.code]);
  }
  throw error;
}

async function authenticate(deps: DrillHandlerDeps) {
  const resolved = await resolveVerifiedLearner(
    deps.auth,
    deps.db,
    deps.clock ?? new SystemClock(),
  );
  if (resolved.ok) {
    return { learnerId: resolved.learner.learnerId, response: null };
  }
  return {
    learnerId: null,
    response: failure(
      resolved.code,
      resolved.code === "email_verification_required"
        ? "A verified email address is required before accessing Intercept."
        : resolved.code === "learner_suspended"
          ? "This Learner record is currently suspended."
          : "Authentication is required to access this endpoint.",
      resolved.status,
    ),
  };
}

function serviceDeps(deps: DrillHandlerDeps) {
  return {
    db: deps.db,
    clock: deps.clock ?? new SystemClock(),
    catalog: deps.catalog,
    newSeed: deps.newSeed,
  };
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** `GET /api/drills/meta` — dynamic drill-pool counts, weak Exam Domains, recent sessions. */
export async function handleDrillMetaGet(deps: DrillHandlerDeps): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  const meta = await getDrillLauncherMeta(serviceDeps(deps), { learnerId: auth.learnerId });
  return json(meta, 200);
}

/** `POST /api/drills` — creates a Scenario Drill strictly from `pool === "drill"`. */
export async function handleDrillStart(
  request: NextRequest,
  deps: DrillHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const parsed = StartDrillBodySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return failure(
      "invalid_request",
      "Expected { mode: 'quick_5' | 'full_15', filterScenario?, filterDomain?, paceTimerEnabled? }.",
      400,
    );
  }
  try {
    const view = await startScenarioDrill(serviceDeps(deps), {
      learnerId: auth.learnerId,
      mode: parsed.data.mode,
      filterScenario: parsed.data.filterScenario ?? null,
      filterDomain: parsed.data.filterDomain ?? null,
      paceTimerEnabled: parsed.data.paceTimerEnabled === true,
    });
    return json(view, 200);
  } catch (error) {
    return drillFailure(error);
  }
}

/** `GET /api/drills/:drillId` — keyless for unanswered items, debrief for submitted items. */
export async function handleDrillGet(
  drillId: string,
  deps: DrillHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  if (!UuidSchema.safeParse(drillId).success) {
    return failure("drill_not_found", "Scenario Drill not found.", 404);
  }
  const view = await getScenarioDrill(serviceDeps(deps), { learnerId: auth.learnerId, drillId });
  if (!view) {
    return failure("drill_not_found", "Scenario Drill not found.", 404);
  }
  return json(view, 200);
}

/** `POST /api/drills/:drillId/items/:itemId/submit` — grades one item + updates FSRS-7 memory. */
export async function handleDrillItemSubmit(
  request: NextRequest,
  drillId: string,
  itemId: string,
  deps: DrillHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  if (!UuidSchema.safeParse(drillId).success) {
    return failure("drill_not_found", "Scenario Drill not found.", 404);
  }
  const parsed = SubmitDrillItemBodySchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return failure("invalid_request", "Expected { selected: 'A'|'B'|'C'|'D', flagged? }.", 400);
  }
  try {
    const result = await submitDrillItemAnswer(serviceDeps(deps), {
      learnerId: auth.learnerId,
      drillId,
      itemId,
      selected: parsed.data.selected,
      flagged: parsed.data.flagged,
    });
    return json(result, 200);
  } catch (error) {
    return drillFailure(error);
  }
}
