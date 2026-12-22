import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import type { AssessmentCatalog } from "@/lib/assessment/catalog";
import {
  AssessmentError,
  type AssessmentErrorCode,
  getTestAttempt,
  setTestAttemptItemFlag,
  startTestAttempt,
  submitTestAttempt,
} from "@/lib/assessment/test-service";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";

export interface TestAttemptHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly catalog: AssessmentCatalog;
  readonly clock?: Clock;
  readonly newSeed?: () => string;
}

const NO_STORE = { "Cache-Control": "no-store" } as const;
const UuidSchema = z.string().uuid();
const StartBodySchema = z.object({ lessonId: z.string().min(1).max(64) }).strict();
const FlagPatchBodySchema = z
  .object({
    itemId: z.string().min(1).max(64),
    flagged: z.boolean(),
  })
  .strict();
const SubmitBodySchema = z
  .object({
    answers: z
      .array(
        z
          .object({
            itemId: z.string().min(1).max(64),
            selected: z.enum(["A", "B", "C", "D"]),
            flagged: z.boolean().default(false),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();

const STATUS_BY_CODE: Record<AssessmentErrorCode, number> = {
  lesson_has_no_test: 404,
  attempt_not_found: 404,
  attempt_already_submitted: 409,
  invalid_submission: 422,
};

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function failure(error: string, message: string, status: number): NextResponse {
  return json({ error, message }, status);
}

function assessmentFailure(error: unknown): NextResponse {
  if (error instanceof AssessmentError) {
    return failure(error.code, error.message, STATUS_BY_CODE[error.code]);
  }
  throw error;
}

async function authenticate(deps: TestAttemptHandlerDeps) {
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

function serviceDeps(deps: TestAttemptHandlerDeps) {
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

/** `POST /api/tests/attempts` — starts (or resumes) the Lesson's Test; keyless payload. */
export async function handleAttemptStart(
  request: NextRequest,
  deps: TestAttemptHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const body = StartBodySchema.safeParse(await readJson(request));
  if (!body.success) {
    return failure("invalid_request", "Expected a JSON body with a lessonId.", 400);
  }
  try {
    const view = await startTestAttempt(serviceDeps(deps), {
      learnerId: auth.learnerId,
      lessonId: body.data.lessonId,
    });
    return json(view, 200);
  } catch (error) {
    return assessmentFailure(error);
  }
}

/** `GET /api/tests/attempts/:id` — keyless while in progress, the debrief once submitted. */
export async function handleAttemptGet(
  attemptId: string,
  deps: TestAttemptHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  if (!UuidSchema.safeParse(attemptId).success) {
    return failure("attempt_not_found", "Test attempt not found.", 404);
  }
  const view = await getTestAttempt(serviceDeps(deps), { learnerId: auth.learnerId, attemptId });
  if (!view) {
    return failure("attempt_not_found", "Test attempt not found.", 404);
  }
  return json(view, 200);
}

/** `PATCH /api/tests/attempts/:id` — persists mid-attempt Flag for Review toggles. */
export async function handleAttemptFlagPatch(
  request: NextRequest,
  attemptId: string,
  deps: TestAttemptHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  if (!UuidSchema.safeParse(attemptId).success) {
    return failure("attempt_not_found", "Test attempt not found.", 404);
  }
  const body = FlagPatchBodySchema.safeParse(await readJson(request));
  if (!body.success) {
    return failure("invalid_request", "Expected a JSON body with { itemId, flagged }.", 400);
  }
  try {
    const updated = await setTestAttemptItemFlag(serviceDeps(deps), {
      learnerId: auth.learnerId,
      attemptId,
      itemId: body.data.itemId,
      flagged: body.data.flagged,
    });
    return json(updated, 200);
  } catch (error) {
    return assessmentFailure(error);
  }
}

/** `POST /api/tests/attempts/:id/submit` — server-authoritative grading + Learner Memory. */
export async function handleAttemptSubmit(
  request: NextRequest,
  attemptId: string,
  deps: TestAttemptHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;
  if (!UuidSchema.safeParse(attemptId).success) {
    return failure("attempt_not_found", "Test attempt not found.", 404);
  }
  const body = SubmitBodySchema.safeParse(await readJson(request));
  if (!body.success) {
    return failure("invalid_request", "Expected answers: [{ itemId, selected, flagged }].", 400);
  }
  try {
    const view = await submitTestAttempt(serviceDeps(deps), {
      learnerId: auth.learnerId,
      attemptId,
      answers: body.data.answers,
    });
    return json(view, 200);
  } catch (error) {
    return assessmentFailure(error);
  }
}
