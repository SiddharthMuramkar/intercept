import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { AppDb } from "@/db/client";
import type { AssessmentCatalog } from "@/lib/assessment/catalog";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import {
  getMockExamItem,
  getMockExamOverview,
  getMockExamSession,
  MockExamError,
  type MockExamErrorCode,
  saveMockExamAnswer,
  startMockExam,
  submitMockExam,
} from "@/lib/mock-exam/service";

export interface MockExamsHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly catalog: AssessmentCatalog;
  readonly clock?: Clock;
  readonly newSeed?: () => string;
  readonly rng?: () => number;
}

const NO_STORE = { "Cache-Control": "no-store" } as const;
const UuidSchema = z.string().uuid();
const PositionSchema = z.coerce.number().int().min(1).max(60);

const StartSessionBodySchema = z
  .object({
    confirmRepeatPractice: z.boolean().optional(),
  })
  .strict();

const PatchAnswerBodySchema = z
  .object({
    selectedDisplay: z.enum(["A", "B", "C", "D"]).nullable().optional(),
    flagged: z.boolean().optional(),
  })
  .strict();

const STATUS_BY_ERROR: Record<MockExamErrorCode, number> = {
  insufficient_mock_bank: 409,
  repeat_confirmation_required: 409,
  session_not_found: 404,
  session_not_active: 409,
  session_expired: 409,
  item_not_found: 404,
  item_not_delivered: 409,
  invalid_position: 400,
  invalid_answer: 400,
};

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function fail(
  error: string,
  message: string,
  status: number,
  extra?: Readonly<Record<string, unknown>>,
): NextResponse {
  return json({ error, message, ...extra }, status);
}

async function authenticate(deps: MockExamsHandlerDeps) {
  const clock = deps.clock ?? new SystemClock();
  const resolved = await resolveVerifiedLearner(deps.auth, deps.db, clock);
  if (resolved.ok) {
    return { learnerId: resolved.learner.learnerId, clock, response: null };
  }
  return {
    learnerId: null,
    clock,
    response: fail(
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

async function readJsonOrEmpty(request: NextRequest): Promise<unknown> {
  try {
    const text = await request.text();
    if (!text.trim()) return {};
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function handleDomainError(error: unknown): NextResponse {
  if (error instanceof MockExamError) {
    return fail(error.code, error.message, STATUS_BY_ERROR[error.code], error.details);
  }
  throw error;
}

/** `GET /api/mocks` — readiness overview, pool stock, active session summary, history. */
export async function handleMockExamOverviewGet(deps: MockExamsHandlerDeps): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const overview = await getMockExamOverview(
    { db: deps.db, clock: auth.clock, catalog: deps.catalog, newSeed: deps.newSeed, rng: deps.rng },
    { learnerId: auth.learnerId },
  );
  return json(overview, 200);
}

/** `POST /api/mocks/sessions` — start or resume a Mock Exam sitting (zero stems returned). */
export async function handleMockExamSessionStart(
  request: NextRequest,
  deps: MockExamsHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const parsed = StartSessionBodySchema.safeParse(await readJsonOrEmpty(request));
  if (!parsed.success) {
    return fail("invalid_request", "Invalid Mock Exam start payload.", 400);
  }

  try {
    const session = await startMockExam(
      {
        db: deps.db,
        clock: auth.clock,
        catalog: deps.catalog,
        newSeed: deps.newSeed,
        rng: deps.rng,
      },
      {
        learnerId: auth.learnerId,
        confirmRepeatPractice: parsed.data.confirmRepeatPractice === true,
      },
    );
    return json(session, 201);
  } catch (error) {
    return handleDomainError(error);
  }
}

/** `GET /api/mocks/sessions/:sessionId` — active slot metadata OR terminal report. */
export async function handleMockExamSessionGet(
  sessionId: string,
  deps: MockExamsHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  if (!UuidSchema.safeParse(sessionId).success) {
    return fail("session_not_found", "Mock Exam session not found.", 404);
  }

  const session = await getMockExamSession(
    { db: deps.db, clock: auth.clock, catalog: deps.catalog, newSeed: deps.newSeed, rng: deps.rng },
    { learnerId: auth.learnerId, sessionId },
  );
  if (!session) {
    return fail("session_not_found", "Mock Exam session not found.", 404);
  }
  return json(session, 200);
}

/** `GET /api/mocks/sessions/:sessionId/items/:position` — single-item on-demand delivery. */
export async function handleMockExamItemGet(
  sessionId: string,
  rawPosition: string,
  deps: MockExamsHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  if (!UuidSchema.safeParse(sessionId).success) {
    return fail("session_not_found", "Mock Exam session not found.", 404);
  }
  const pos = PositionSchema.safeParse(rawPosition);
  if (!pos.success) {
    return fail("invalid_position", "Position must be an integer between 1 and 60.", 400);
  }

  try {
    const item = await getMockExamItem(
      { db: deps.db, clock: auth.clock, catalog: deps.catalog },
      { learnerId: auth.learnerId, sessionId, position: pos.data },
    );
    return json(item, 200);
  } catch (error) {
    return handleDomainError(error);
  }
}

/** `PATCH /api/mocks/sessions/:sessionId/items/:position` — autosave answer / Flag for Review. */
export async function handleMockExamItemPatch(
  request: NextRequest,
  sessionId: string,
  rawPosition: string,
  deps: MockExamsHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  if (!UuidSchema.safeParse(sessionId).success) {
    return fail("session_not_found", "Mock Exam session not found.", 404);
  }
  const pos = PositionSchema.safeParse(rawPosition);
  if (!pos.success) {
    return fail("invalid_position", "Position must be an integer between 1 and 60.", 400);
  }
  const parsed = PatchAnswerBodySchema.safeParse(await readJsonOrEmpty(request));
  if (!parsed.success) {
    return fail("invalid_answer", "Invalid answer autosave payload.", 400);
  }

  try {
    const saved = await saveMockExamAnswer(
      { db: deps.db, clock: auth.clock, catalog: deps.catalog },
      {
        learnerId: auth.learnerId,
        sessionId,
        position: pos.data,
        selectedDisplay: parsed.data.selectedDisplay,
        flagged: parsed.data.flagged,
      },
    );
    return json(saved, 200);
  } catch (error) {
    return handleDomainError(error);
  }
}

/** `POST /api/mocks/sessions/:sessionId/{submit|abandon}` — finalize sitting & build report. */
export async function handleMockExamSubmit(
  sessionId: string,
  mode: "submit" | "abandon",
  deps: MockExamsHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  if (!UuidSchema.safeParse(sessionId).success) {
    return fail("session_not_found", "Mock Exam session not found.", 404);
  }

  try {
    const result = await submitMockExam(
      { db: deps.db, clock: auth.clock, catalog: deps.catalog },
      { learnerId: auth.learnerId, sessionId, mode },
    );
    return json(result, 200);
  } catch (error) {
    return handleDomainError(error);
  }
}
