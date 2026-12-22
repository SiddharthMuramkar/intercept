import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AuthPort } from "@/core/ports/auth";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { SearchPort } from "@/core/ports/search";
import type { TutorModelPort } from "@/core/ports/tutor-model";
import {
  computeParallelExtractCostMicroUsd,
  computeParallelSearchCostMicroUsd,
  parseQuotaConfig,
} from "@/core/quotas/config";
import type { QuotaConfig } from "@/core/quotas/types";
import type { CircuitBreaker } from "@/core/rag/circuit-breaker";
import type { RagRetrieverPort } from "@/core/rag/types";
import {
  createTutorSessionService,
  TutorServiceError,
  type TutorServiceErrorCode,
} from "@/core/tutor/session-service";
import {
  type TutorClientStreamEvent,
  type TutorSessionScope,
  toPublicTutorMessages,
  toPublicTutorSession,
} from "@/core/tutor/types";
import { validateWidgetSnapshot } from "@/core/tutor/widget-sync";
import type { AppDb } from "@/db/client";
import {
  admitParallelCall,
  admitTutorTurn,
  attachStreamLeaseSession,
  getPublicGlobalAiStatus,
  heartbeatStreamLease,
  latchBillingBreaker,
  recordGlobalAiSpend,
  refundTutorTurn,
  releaseStreamLease,
} from "@/db/repositories/quotas";
import {
  createPostgresTutorRepository,
  loadFrozenLearnerMemorySnapshot,
  type SessionExtractionEnqueueHook,
} from "@/db/repositories/tutor-sessions";
import { resolveVerifiedLearner } from "@/lib/auth/resolve-learner";
import type { WidgetValidTargets } from "@/widgets/contract";
import { createTutorSseResponse } from "./tutor-sse";

export interface LessonTutorContext {
  readonly contextPrefix: string;
  readonly validTargets: WidgetValidTargets;
}

export type TestDebriefTutorContext =
  | { readonly status: "in_progress" }
  | { readonly status: "submitted"; readonly contextPrefix: string };

export type DrillDebriefTutorContext =
  | { readonly status: "unanswered" }
  | { readonly status: "submitted"; readonly contextPrefix: string };

export interface TutorHandlerDeps {
  readonly auth: AuthPort;
  readonly db: AppDb;
  readonly model: TutorModelPort;
  readonly clock?: Clock;
  readonly hasActiveTestAttempt: (learnerId: string) => Promise<boolean>;
  readonly hasActiveMockExam?: (learnerId: string) => Promise<boolean>;
  readonly resolveLessonContext: (lessonId: string) => Promise<LessonTutorContext | null>;
  readonly resolveTestDebriefContext: (
    learnerId: string,
    attemptId: string,
  ) => Promise<TestDebriefTutorContext | null>;
  readonly resolveMockDebriefContext?: (
    learnerId: string,
    mockSessionId: string,
  ) => Promise<TestDebriefTutorContext | null>;
  readonly resolveDrillDebriefContext?: (
    learnerId: string,
    drillId: string,
    itemId: string,
  ) => Promise<DrillDebriefTutorContext | null>;
  readonly ragRetriever?: RagRetrieverPort;
  readonly searchPort?: SearchPort | null;
  readonly searchBreaker?: CircuitBreaker;
  readonly maxCompletionTokens?: number;
  readonly enqueueExtraction?: SessionExtractionEnqueueHook;
  readonly quotaConfig?: QuotaConfig;
  readonly onAlertCheckNeeded?: () => Promise<void> | void;
}

const NO_STORE = { "Cache-Control": "no-store" } as const;
const UuidSchema = z.string().uuid();

const PostMessageBodySchema = z
  .object({
    sessionId: z.string().uuid().optional(),
    scopeType: z.enum(["lesson", "test_debrief", "drill_debrief", "mock_debrief"]),
    lessonId: z.string().min(1).max(64).optional(),
    attemptId: z.string().uuid().optional(),
    drillId: z.string().uuid().optional(),
    itemId: z.string().min(1).max(64).optional(),
    mockSessionId: z.string().uuid().optional(),
    message: z.string().trim().min(1).max(4_000),
    widgetSnapshot: z.unknown().optional(),
    escalatedFromSimplerView: z.boolean().optional(),
    modeHint: z.enum(["auto", "explain"]).optional(),
  })
  .strict();

const STATUS_BY_ERROR: Record<TutorServiceErrorCode, number> = {
  tutor_locked_active_test: 409,
  session_not_found: 404,
  session_closed: 409,
  invalid_scope: 400,
};

function json(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

function failure(error: string, message: string, status: number): NextResponse {
  return json({ error, message }, status);
}

async function authenticate(deps: TutorHandlerDeps) {
  const resolved = await resolveVerifiedLearner(
    deps.auth,
    deps.db,
    deps.clock ?? new SystemClock(),
  );
  if (resolved.ok) {
    return {
      learnerId: resolved.learner.learnerId,
      workosUserId: resolved.identity.workosUserId,
      response: null,
    };
  }
  return {
    learnerId: null,
    workosUserId: null,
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

function shouldRefundErrorCode(errorCode: string | null): boolean {
  return errorCode !== null && errorCode !== "aborted" && errorCode !== "tool_loop_limit_exceeded";
}

function buildService(
  deps: TutorHandlerDeps,
  quotaHooks?: {
    readonly workosUserId: string;
    readonly quotaConfig: QuotaConfig;
  },
) {
  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = quotaHooks?.quotaConfig ?? deps.quotaConfig ?? parseQuotaConfig(process.env);
  return createTutorSessionService({
    repo: createPostgresTutorRepository(deps.db, {
      enqueueExtraction: deps.enqueueExtraction,
    }),
    model: deps.model,
    clock,
    hasActiveTestAttempt: deps.hasActiveTestAttempt,
    loadMemorySnapshot: (learnerId, now) =>
      loadFrozenLearnerMemorySnapshot(deps.db, learnerId, now),
    ragRetriever: deps.ragRetriever,
    searchPort: deps.searchPort,
    searchBreaker: deps.searchBreaker,
    maxCompletionTokens: deps.maxCompletionTokens,
    admitParallelCall: quotaHooks
      ? async (learnerId, now) => {
          const adm = await admitParallelCall(deps.db, {
            learnerId,
            workosUserId: quotaHooks.workosUserId,
            config: quotaConfig,
            now,
          });
          if (adm.allowed) {
            return { allowed: true as const };
          }
          return { allowed: false as const, reason: adm.reason, message: adm.message };
        }
      : undefined,
    onParallelCallCompleted: quotaHooks
      ? async (meta) => {
          const costMicroUsd =
            meta?.toolName === "read_doc_page"
              ? computeParallelExtractCostMicroUsd(meta.urlCount ?? 1)
              : computeParallelSearchCostMicroUsd(meta?.resultCount ?? 0);
          await recordGlobalAiSpend(deps.db, {
            provider: "parallel",
            costMicroUsd,
            config: quotaConfig,
            now: clock.now(),
          });
        }
      : undefined,
    onUsageRecorded: quotaHooks
      ? async (_usage, costMicroUsd) => {
          await recordGlobalAiSpend(deps.db, {
            provider: "lithosai",
            costMicroUsd,
            config: quotaConfig,
            now: clock.now(),
          });
        }
      : undefined,
    onBillingQuotaExhausted: quotaHooks
      ? async (err) => {
          await latchBillingBreaker(deps.db, {
            reason: err.message,
            errorCode: err.errorCode,
            now: clock.now(),
          });
          await Promise.resolve(deps.onAlertCheckNeeded?.()).catch(() => undefined);
        }
      : undefined,
  });
}

function parseScopeFromQuery(url: URL): TutorSessionScope | null {
  const scopeType = url.searchParams.get("scopeType");
  if (scopeType === "lesson") {
    const lessonId = url.searchParams.get("lessonId");
    return lessonId ? { scopeType: "lesson", lessonId } : null;
  }
  if (scopeType === "test_debrief") {
    const attemptId = url.searchParams.get("attemptId");
    if (!attemptId || !UuidSchema.safeParse(attemptId).success) return null;
    return { scopeType: "test_debrief", attemptId };
  }
  if (scopeType === "mock_debrief") {
    const mockSessionId = url.searchParams.get("mockSessionId");
    if (!mockSessionId || !UuidSchema.safeParse(mockSessionId).success) return null;
    return { scopeType: "mock_debrief", mockSessionId };
  }
  if (scopeType === "drill_debrief") {
    const drillId = url.searchParams.get("drillId");
    const itemId = url.searchParams.get("itemId");
    if (!drillId || !UuidSchema.safeParse(drillId).success || !itemId) return null;
    return { scopeType: "drill_debrief", drillId, drillItemId: itemId };
  }
  return null;
}

/** `GET /api/tutor/sessions?scopeType=...` — client-safe transcript (zero reasoning_content). */
export async function handleTutorSessionGet(
  request: NextRequest,
  deps: TutorHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const scope = parseScopeFromQuery(new URL(request.url));
  if (!scope) {
    return failure(
      "invalid_scope",
      "Expected scopeType=lesson&lessonId=..., test_debrief&attemptId=<uuid>, drill_debrief&drillId=<uuid>&itemId=..., or mock_debrief&mockSessionId=<uuid>.",
      400,
    );
  }

  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const aiStatus = await getPublicGlobalAiStatus(deps.db, quotaConfig, clock.now());

  if (await deps.hasActiveTestAttempt(auth.learnerId)) {
    return json(
      { locked: true, reason: "active_test_attempt", session: null, messages: [], aiStatus },
      200,
    );
  }
  if (deps.hasActiveMockExam && (await deps.hasActiveMockExam(auth.learnerId))) {
    return json(
      { locked: true, reason: "active_mock_exam", session: null, messages: [], aiStatus },
      200,
    );
  }

  if (scope.scopeType === "drill_debrief" && deps.resolveDrillDebriefContext) {
    const drillCtx = await deps.resolveDrillDebriefContext(
      auth.learnerId,
      scope.drillId ?? "",
      scope.drillItemId ?? "",
    );
    if (!drillCtx) {
      return failure("drill_item_not_found", "Scenario Drill item not found.", 404);
    }
    if (drillCtx.status !== "submitted") {
      return json(
        { locked: true, reason: "unanswered_drill_item", session: null, messages: [], aiStatus },
        200,
      );
    }
  }

  const service = buildService(deps);
  const existing = await service.getActiveSession(auth.learnerId, scope);
  if (!existing) {
    return json({ locked: false, session: null, messages: [], aiStatus }, 200);
  }
  return json(
    {
      locked: false,
      session: toPublicTutorSession(existing.session),
      messages: toPublicTutorMessages(existing.messages),
      aiStatus,
    },
    200,
  );
}

/** `POST /api/tutor/sessions/:sessionId/close` — closes session & nulls reasoning_content. */
export async function handleTutorSessionClose(
  sessionId: string,
  deps: TutorHandlerDeps,
): Promise<NextResponse> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  if (!UuidSchema.safeParse(sessionId).success) {
    return failure("session_not_found", "Tutor Session not found.", 404);
  }

  const service = buildService(deps);
  const closed = await service.closeSession(auth.learnerId, sessionId);
  if (!closed) {
    return failure("session_not_found", "Tutor Session not found.", 404);
  }
  return json(
    {
      status: closed.status,
      sessionId: closed.tutorSessionId,
      reasoningPruned: closed.reasoningPrunedAt !== null,
    },
    200,
  );
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/** `POST /api/tutor/messages` — fail-closed Tutor SSE streaming endpoint. */
export async function handleTutorMessagePost(
  request: NextRequest,
  deps: TutorHandlerDeps,
): Promise<Response> {
  const auth = await authenticate(deps);
  if (auth.response) return auth.response;

  const parsedBody = PostMessageBodySchema.safeParse(await readJson(request));
  if (!parsedBody.success) {
    return failure("invalid_request", "Invalid Tutor message payload.", 400);
  }
  const input = parsedBody.data;

  // Fail closed immediately on active Test or Mock Exam attempts (even for forged POSTs).
  if (await deps.hasActiveTestAttempt(auth.learnerId)) {
    return failure(
      "tutor_locked_active_test",
      "The Tutor is locked while a Test attempt is in progress. Submit your Test to unlock it.",
      409,
    );
  }
  if (deps.hasActiveMockExam && (await deps.hasActiveMockExam(auth.learnerId))) {
    return failure(
      "tutor_locked_active_mock",
      "The Tutor is locked while a Mock Exam is in progress. Submit or finalize your Mock Exam to unlock it.",
      409,
    );
  }

  let scope: TutorSessionScope;
  let contextPrefix: string;
  let validTargets: WidgetValidTargets | null = null;
  let widgetSnapshot = null;

  if (input.scopeType === "lesson") {
    if (!input.lessonId) {
      return failure("invalid_scope", "lessonId is required for Lesson Tutor requests.", 400);
    }
    const lessonCtx = await deps.resolveLessonContext(input.lessonId);
    if (!lessonCtx) {
      return failure("lesson_not_found", "Lesson not found.", 404);
    }
    if (input.widgetSnapshot !== undefined && input.widgetSnapshot !== null) {
      const snap = validateWidgetSnapshot(input.widgetSnapshot);
      if (!snap.ok) {
        return failure(snap.errorCode, snap.message, 422);
      }
      widgetSnapshot = snap.snapshot;
    }
    scope = { scopeType: "lesson", lessonId: input.lessonId };
    contextPrefix = lessonCtx.contextPrefix;
    validTargets = lessonCtx.validTargets;
  } else if (input.scopeType === "test_debrief") {
    if (!input.attemptId) {
      return failure(
        "invalid_scope",
        "attemptId is required for Test debrief Tutor requests.",
        400,
      );
    }
    const debriefCtx = await deps.resolveTestDebriefContext(auth.learnerId, input.attemptId);
    if (!debriefCtx) {
      return failure("attempt_not_found", "Test attempt not found.", 404);
    }
    if (debriefCtx.status !== "submitted") {
      return failure(
        "tutor_locked_active_test",
        "The Tutor is locked until this Test attempt is submitted.",
        409,
      );
    }
    scope = { scopeType: "test_debrief", attemptId: input.attemptId };
    contextPrefix = debriefCtx.contextPrefix;
    validTargets = null;
  } else if (input.scopeType === "mock_debrief") {
    if (!input.mockSessionId) {
      return failure(
        "invalid_scope",
        "mockSessionId is required for Mock Exam debrief Tutor requests.",
        400,
      );
    }
    if (!deps.resolveMockDebriefContext) {
      return failure("invalid_scope", "Mock Exam debrief Tutor is not configured.", 400);
    }
    const debriefCtx = await deps.resolveMockDebriefContext(auth.learnerId, input.mockSessionId);
    if (!debriefCtx) {
      return failure("session_not_found", "Mock Exam session not found.", 404);
    }
    if (debriefCtx.status !== "submitted") {
      return failure(
        "tutor_locked_active_mock",
        "The Tutor is locked until this Mock Exam session is finalized.",
        409,
      );
    }
    scope = { scopeType: "mock_debrief", mockSessionId: input.mockSessionId };
    contextPrefix = debriefCtx.contextPrefix;
    validTargets = null;
  } else {
    if (!input.drillId || !input.itemId) {
      return failure(
        "invalid_scope",
        "drillId and itemId are required for Scenario Drill debrief Tutor requests.",
        400,
      );
    }
    if (!deps.resolveDrillDebriefContext) {
      return failure(
        "drill_debrief_unavailable",
        "Scenario Drill debrief Tutor is unavailable.",
        503,
      );
    }
    const drillCtx = await deps.resolveDrillDebriefContext(
      auth.learnerId,
      input.drillId,
      input.itemId,
    );
    if (!drillCtx) {
      return failure("drill_item_not_found", "Scenario Drill item not found.", 404);
    }
    if (drillCtx.status !== "submitted") {
      return failure(
        "tutor_locked_unanswered_item",
        "Submit this Scenario Drill item to unlock Tutor debrief coaching.",
        409,
      );
    }
    scope = { scopeType: "drill_debrief", drillId: input.drillId, drillItemId: input.itemId };
    contextPrefix = drillCtx.contextPrefix;
    validTargets = null;
  }

  const clock = deps.clock ?? new SystemClock();
  const quotaConfig = deps.quotaConfig ?? parseQuotaConfig(process.env);
  const admission = await admitTutorTurn(deps.db, {
    learnerId: auth.learnerId,
    workosUserId: auth.workosUserId,
    tutorSessionId: input.sessionId ?? null,
    config: quotaConfig,
    now: clock.now(),
  });
  if (!admission.allowed) {
    return NextResponse.json(
      {
        error: admission.code,
        message: admission.message,
        retryAfterSeconds: admission.retryAfterSeconds,
        resetAtIso: admission.resetAtIso,
      },
      {
        status: admission.httpStatus,
        headers: {
          ...NO_STORE,
          "Retry-After": String(admission.retryAfterSeconds),
        },
      },
    );
  }

  const heartbeatInterval = setInterval(() => {
    void heartbeatStreamLease(
      deps.db,
      auth.learnerId,
      admission.streamId,
      admission.leaseTtlSeconds,
      clock.now(),
    ).catch(() => undefined);
  }, admission.heartbeatSeconds * 1_000);
  heartbeatInterval.unref?.();

  let cleanedUp = false;
  const releaseResources = async (refundReason: string | null) => {
    if (cleanedUp) return;
    cleanedUp = true;
    clearInterval(heartbeatInterval);
    request.signal.removeEventListener("abort", onRequestAbort);
    if (refundReason) {
      await refundTutorTurn(
        deps.db,
        auth.learnerId,
        admission.requestId,
        refundReason,
        clock.now(),
      ).catch(() => undefined);
    }
    await releaseStreamLease(deps.db, auth.learnerId, admission.streamId).catch(() => undefined);
  };

  const abortController = new AbortController();
  const onRequestAbort = () => abortController.abort();
  if (request.signal.aborted) {
    abortController.abort();
  } else {
    request.signal.addEventListener("abort", onRequestAbort, { once: true });
  }

  const service = buildService(deps, {
    workosUserId: auth.workosUserId,
    quotaConfig,
  });
  const iterator = service.streamTurn({
    learnerId: auth.learnerId,
    sessionId: input.sessionId,
    scope,
    contextPrefix,
    validTargets,
    message: input.message,
    widgetSnapshot,
    escalatedFromSimplerView:
      input.scopeType === "lesson" ? input.escalatedFromSimplerView === true : false,
    modeHint: input.modeHint,
    signal: abortController.signal,
  });

  // Prime the first event before committing HTTP 200 SSE headers so domain errors return 404/409 JSON.
  const initialEvents: TutorClientStreamEvent[] = [];
  try {
    const first = await iterator.next();
    if (!first.done) {
      initialEvents.push(first.value);
    }
  } catch (error) {
    await releaseResources(error instanceof TutorServiceError ? error.code : "pre_stream_error");
    if (error instanceof TutorServiceError) {
      return failure(error.code, error.message, STATUS_BY_ERROR[error.code]);
    }
    throw error;
  }

  return createTutorSseResponse(initialEvents, iterator, abortController, {
    onEvent: async (event) => {
      if (event.type === "session") {
        await attachStreamLeaseSession(
          deps.db,
          auth.learnerId,
          admission.streamId,
          admission.requestId,
          event.sessionId,
        ).catch(() => undefined);
      }
    },
    onFinalize: async (outcome) => {
      const refundReason = shouldRefundErrorCode(outcome.errorCode)
        ? outcome.errorCode
        : outcome.threw && !outcome.completed
          ? "stream_error"
          : null;
      await releaseResources(refundReason);
    },
  });
}
