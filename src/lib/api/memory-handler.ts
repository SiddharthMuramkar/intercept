import { NextResponse } from "next/server";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import {
  dismissLearnerMisconception,
  loadLearnerMemoryOverview,
  resetLearnerConceptSchedule,
  resetLearnerMisconception,
} from "@/lib/memory/memory-view-service";

export interface MemoryHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly clock?: Clock;
}

const NO_STORE = { "Cache-Control": "no-store" } as const;

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function failure(error: string, message: string, status: number): NextResponse {
  return json({ error, message }, status);
}

async function authenticate(deps: MemoryHandlerDeps) {
  const clock = deps.clock ?? new SystemClock();
  const resolved = await resolveVerifiedLearner(deps.auth, deps.db, clock);
  if (resolved.ok) {
    return { learnerId: resolved.learner.learnerId, clock, response: null };
  }
  return {
    learnerId: null,
    clock,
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

/** `GET /api/memory` — transparent Learner Memory overview + 3-card Up Next strip. */
export async function handleMemoryGet(deps: MemoryHandlerDeps): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const overview = await loadLearnerMemoryOverview(deps.db, auth.learnerId, auth.clock.now());
  return json(overview, 200);
}

/** `POST /api/memory/misconceptions/:code/dismiss` — marks `dismissed_by_learner`. */
export async function handleMisconceptionDismissPost(
  code: string,
  deps: MemoryHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const result = await dismissLearnerMisconception(
    deps.db,
    auth.learnerId,
    decodeURIComponent(code),
    auth.clock.now(),
  );
  if (!result) {
    return failure("misconception_not_found", "Misconception record not found.", 404);
  }
  return json(result, 200);
}

/** `POST /api/memory/misconceptions/:code/reset` — resets dismissal/remediation audit state. */
export async function handleMisconceptionResetPost(
  code: string,
  deps: MemoryHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const result = await resetLearnerMisconception(
    deps.db,
    auth.learnerId,
    decodeURIComponent(code),
    auth.clock.now(),
  );
  if (!result) {
    return failure("misconception_not_found", "Misconception record not found.", 404);
  }
  return json(result, 200);
}

/** `POST /api/memory/concepts/:conceptId/reset` — resets FSRS-7 schedule (keeps review ledger). */
export async function handleConceptResetPost(
  conceptId: string,
  deps: MemoryHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const result = await resetLearnerConceptSchedule(
    deps.db,
    auth.learnerId,
    decodeURIComponent(conceptId),
    auth.clock.now(),
  );
  if (!result) {
    return failure("concept_not_found", "Concept state not found.", 404);
  }
  return json(result, 200);
}
