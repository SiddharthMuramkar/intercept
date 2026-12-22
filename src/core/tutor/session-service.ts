/**
 * Framework-free Persistent AI Tutor Session orchestration service (ADR-0001 / ADR-0004 / ADR-0007).
 *
 * Enforces:
 * - Fail-closed Tutor lock while any Test attempt is active.
 * - Verbatim Preserved Thinking replay (`reasoning_content` + `tool_calls`) server-side only.
 * - Zero raw `reasoning_content` leakage to client stream events.
 * - Allowlisted Widget command validation during Lessons; hard block during debriefs.
 * - Bounded tool-call loop (`TUTOR_MAX_TOOL_LOOP_STEPS`).
 * - Safe empty vs. partial `finish_reason === "length"` handling.
 * - Auto-compaction & session rollover at 120K prompt tokens or 20 Learner turns.
 * - Explicit `closed` session protection.
 */

import type { Clock } from "@/core/ports/clock";
import type { SearchPort } from "@/core/ports/search";
import type { TutorModelPort, TutorToolCall, TutorUsage } from "@/core/ports/tutor-model";
import { buildQuotaErrorBanner } from "@/core/quotas/banner-model";
import type { CircuitBreaker } from "@/core/rag/circuit-breaker";
import { deduplicateCitations } from "@/core/rag/citations";
import { RAG_MAX_TAIL_CHARS } from "@/core/rag/constants";
import {
  buildSearchToolSchemas,
  createTurnSearchExecutor,
  isSearchToolName,
  type ParallelCallCompletedMeta,
} from "@/core/rag/search-tools";
import {
  CITATION_BADGE_BY_SOURCE_TYPE,
  type RagHit,
  type RagPromptChunk,
  type RagRetrieverPort,
  type RetrievalFallbackNotice,
  type TutorCitation,
} from "@/core/rag/types";
import type { WidgetStateSnapshot, WidgetValidTargets } from "@/widgets/contract";
import {
  computeLithosAiCostMicroUsd,
  LITHOSAI_DEFAULT_MAX_COMPLETION_TOKENS,
  TUTOR_MAX_TOOL_LOOP_STEPS,
  TUTOR_ROLLOVER_LEARNER_TURNS,
  TUTOR_ROLLOVER_PROMPT_TOKENS,
} from "./constants";
import { LithosAiError } from "./errors";
import { buildTutorMessages } from "./prompt-builder";
import type { TutorSessionRepository } from "./repository";
import type {
  TutorClientStreamEvent,
  TutorMessageRecord,
  TutorModeHint,
  TutorSessionRecord,
  TutorSessionScope,
} from "./types";
import {
  buildWidgetToolSchemas,
  describeWidgetCommand,
  parseAndValidateWidgetToolCall,
} from "./widget-sync";

export type TutorServiceErrorCode =
  "tutor_locked_active_test" | "session_not_found" | "session_closed" | "invalid_scope";

export class TutorServiceError extends Error {
  readonly code: TutorServiceErrorCode;

  constructor(code: TutorServiceErrorCode, message: string) {
    super(message);
    this.name = "TutorServiceError";
    this.code = code;
  }
}

export interface TutorSessionServiceDeps {
  readonly repo: TutorSessionRepository;
  readonly model: TutorModelPort;
  readonly clock: Clock;
  readonly hasActiveTestAttempt: (learnerId: string) => Promise<boolean>;
  readonly loadMemorySnapshot: (learnerId: string, now: Date) => Promise<string>;
  readonly ragRetriever?: RagRetrieverPort;
  readonly searchPort?: SearchPort | null;
  readonly searchBreaker?: CircuitBreaker;
  readonly maxCompletionTokens?: number;
  readonly admitParallelCall?: (
    learnerId: string,
    now: Date,
  ) => Promise<{ allowed: true } | { allowed: false; reason?: string; message: string }>;
  readonly onParallelCallCompleted?: (meta: ParallelCallCompletedMeta) => Promise<void> | void;
  readonly onUsageRecorded?: (usage: TutorUsage, costMicroUsd: bigint) => Promise<void> | void;
  readonly onBillingQuotaExhausted?: (error: LithosAiError) => Promise<void> | void;
}

export interface StreamTutorTurnInput {
  readonly learnerId: string;
  readonly sessionId?: string;
  readonly scope: TutorSessionScope;
  readonly contextPrefix: string;
  readonly validTargets: WidgetValidTargets | null;
  readonly message: string;
  readonly widgetSnapshot?: WidgetStateSnapshot | null;
  readonly escalatedFromSimplerView?: boolean;
  readonly modeHint?: TutorModeHint;
  readonly signal?: AbortSignal;
}

function buildDeterministicRolloverSummary(
  messages: readonly TutorMessageRecord[],
  priorSummary: string | null,
): string {
  const userTopics = messages
    .filter(
      (m): m is TutorMessageRecord & { content: string } =>
        m.role === "user" && typeof m.content === "string" && m.content.trim().length > 0,
    )
    .slice(-5)
    .map((m) => m.content.trim().slice(0, 120));

  const lastAssistant = [...messages]
    .reverse()
    .find(
      (m) => m.role === "assistant" && typeof m.content === "string" && m.content.trim().length > 0,
    );

  const parts: string[] = [];
  if (priorSummary && priorSummary.trim().length > 0) {
    parts.push(`Earlier: ${priorSummary.trim().slice(0, 260)}`);
  }
  if (userTopics.length > 0) {
    parts.push(`Recent Learner questions: ${userTopics.join(" | ")}`);
  }
  if (lastAssistant?.content) {
    parts.push(`Last Tutor takeaway: ${lastAssistant.content.trim().slice(0, 320)}`);
  }
  return parts.join("\n").slice(0, 1_200) || "Continued coaching session.";
}

function computeCostOrNull(usage: TutorUsage | null): bigint | null {
  if (!usage) return null;
  return computeLithosAiCostMicroUsd(usage);
}

function shouldRolloverSession(learnerTurnCount: number, promptTokens: number): boolean {
  return (
    learnerTurnCount >= TUTOR_ROLLOVER_LEARNER_TURNS || promptTokens >= TUTOR_ROLLOVER_PROMPT_TOKENS
  );
}

function toUserFacingError(error: unknown): {
  code: string;
  message: string;
  retryable: boolean;
} {
  if (error instanceof LithosAiError) {
    if (error.kind === "insufficient_quota") {
      return {
        code: "lithosai_billing_latched",
        message: buildQuotaErrorBanner("lithosai_billing_latched", null).message,
        retryable: false,
      };
    }
    if (error.kind === "rate_limit") {
      return {
        code: "rate_limited",
        message: "The Tutor is busy right now. Wait a moment and retry.",
        retryable: true,
      };
    }
    if (error.kind === "aborted") {
      return {
        code: "aborted",
        message: "Response cancelled.",
        retryable: true,
      };
    }
    return {
      code: error.kind,
      message: error.retryable
        ? "The Tutor hit a temporary connection issue. Please retry."
        : "The Tutor could not complete this request.",
      retryable: error.retryable,
    };
  }
  return {
    code: "internal_error",
    message: "The Tutor hit an unexpected error. Please retry.",
    retryable: true,
  };
}

function formatRagPromptChunks(hits: readonly RagHit[]): RagPromptChunk[] {
  const out: RagPromptChunk[] = [];
  let remainingChars = RAG_MAX_TAIL_CHARS;
  for (const hit of hits) {
    if (remainingChars <= 120) break;
    const excerpt = hit.chunk.body.slice(0, Math.min(1_200, remainingChars)).trim();
    if (!excerpt) continue;
    remainingChars -= excerpt.length;
    out.push({
      sourceBadge: CITATION_BADGE_BY_SOURCE_TYPE[hit.chunk.sourceKind],
      title: hit.chunk.title,
      ...(hit.chunk.headingPath ? { headingPath: hit.chunk.headingPath } : {}),
      url: hit.chunk.url,
      verifiedAt: hit.chunk.verifiedAt,
      excerpt,
    });
  }
  return out;
}

export function createTutorSessionService(deps: TutorSessionServiceDeps) {
  const maxCompletionTokens = deps.maxCompletionTokens ?? LITHOSAI_DEFAULT_MAX_COMPLETION_TOKENS;

  async function resolveSession(
    learnerId: string,
    scope: TutorSessionScope,
    requestedSessionId: string | undefined,
    now: Date,
  ): Promise<{ session: TutorSessionRecord; rolloverFromSessionId?: string }> {
    if (requestedSessionId) {
      let current = await deps.repo.getSessionById(learnerId, requestedSessionId);
      if (!current) {
        throw new TutorServiceError("session_not_found", "Tutor Session not found.");
      }
      if (current.status === "closed") {
        throw new TutorServiceError(
          "session_closed",
          "This Tutor Session is closed. Start a new session to continue.",
        );
      }
      let rolloverFrom: string | undefined;
      let hops = 0;
      while (current.status === "rolled_over" && current.supersededBySessionId && hops < 5) {
        rolloverFrom = current.tutorSessionId;
        const next = await deps.repo.getSessionById(learnerId, current.supersededBySessionId);
        if (!next) break;
        current = next;
        hops += 1;
      }
      if (current.status === "closed") {
        throw new TutorServiceError(
          "session_closed",
          "This Tutor Session is closed. Start a new session to continue.",
        );
      }
      if (current.status === "active") {
        return { session: current, rolloverFromSessionId: rolloverFrom };
      }
    }

    const active = await deps.repo.getActiveSessionForScope(learnerId, scope);
    if (active) {
      return { session: active };
    }

    // Lesson-switch boundary: close any other active Lesson session so its extraction runs.
    if (
      scope.scopeType === "lesson" &&
      scope.lessonId &&
      deps.repo.closeOtherActiveLessonSessions
    ) {
      await deps.repo.closeOtherActiveLessonSessions(learnerId, scope.lessonId, now);
    }

    const frozenMemorySnapshot = await deps.loadMemorySnapshot(learnerId, now);
    const created = await deps.repo.createSession({
      learnerId,
      scope,
      frozenMemorySnapshot,
      now,
    });
    return { session: created };
  }

  return {
    async getActiveSession(learnerId: string, scope: TutorSessionScope) {
      const session = await deps.repo.getActiveSessionForScope(learnerId, scope);
      if (!session) return null;
      const messages = await deps.repo.listMessagesForSession(learnerId, session.tutorSessionId);
      return { session, messages };
    },

    async closeSession(learnerId: string, sessionId: string) {
      const now = deps.clock.now();
      return deps.repo.closeSessionAndPruneReasoning(learnerId, sessionId, now);
    },

    async *streamTurn(input: StreamTutorTurnInput): AsyncGenerator<TutorClientStreamEvent> {
      // Server-enforced lock: fail closed before touching any session or model.
      if (await deps.hasActiveTestAttempt(input.learnerId)) {
        throw new TutorServiceError(
          "tutor_locked_active_test",
          "The Tutor is locked while a Test attempt is in progress. Submit your Test to unlock it.",
        );
      }

      const now = deps.clock.now();
      const resolved = await resolveSession(input.learnerId, input.scope, input.sessionId, now);
      const session = resolved.session;
      const searchEnabled = Boolean(deps.searchPort);
      const tools = searchEnabled
        ? [...buildWidgetToolSchemas(session.scopeType), ...buildSearchToolSchemas()]
        : buildWidgetToolSchemas(session.scopeType);

      const searchExecutor =
        searchEnabled && deps.searchPort
          ? createTurnSearchExecutor({
              searchPort: deps.searchPort,
              breaker: deps.searchBreaker,
              clock: deps.clock,
              sessionId: session.tutorSessionId,
              signal: input.signal,
              admitLiveCall: deps.admitParallelCall
                ? () =>
                    deps.admitParallelCall?.(input.learnerId, deps.clock.now()) ??
                    Promise.resolve({ allowed: true })
                : undefined,
              onCallCompleted: deps.onParallelCallCompleted,
            })
          : null;

      // Retrieve curated local Hybrid RAG passages automatically (never throws).
      let localRagChunks: RagPromptChunk[] = [];
      let localRagCitations: TutorCitation[] = [];
      let ragFallbackNotice: RetrievalFallbackNotice | null = null;
      if (deps.ragRetriever) {
        try {
          const ragResult = await deps.ragRetriever.retrieve(input.message, {
            limit: 5,
            signal: input.signal,
          });
          localRagChunks = formatRagPromptChunks(ragResult.hits);
          localRagCitations = [...ragResult.citations];
          ragFallbackNotice = ragResult.fallbackNotice;
        } catch {
          ragFallbackNotice = {
            scope: "embeddings",
            message: "Local documentation lookup is temporarily unavailable.",
          };
        }
      }

      yield {
        type: "session",
        sessionId: session.tutorSessionId,
        scopeType: session.scopeType,
        status: session.status,
        learnerTurnCount: session.learnerTurnCount,
        ...(resolved.rolloverFromSessionId
          ? { rolloverFromSessionId: resolved.rolloverFromSessionId }
          : {}),
        ...(session.rolloverSummary ? { rolloverSummary: session.rolloverSummary } : {}),
      };

      const history = await deps.repo.listMessagesForSession(
        input.learnerId,
        session.tutorSessionId,
      );
      const initialHistoryLength = history.length;
      const workingHistory: TutorMessageRecord[] = [...history];
      let userMessagePersisted = false;
      let latestUserMessageText: string | undefined = input.message;
      let latestUsage: TutorUsage | null = null;
      let streamedAnyText = false;

      const persistUserMessageIfNeeded = async () => {
        if (userMessagePersisted) return;
        const savedUser = await deps.repo.appendMessage({
          learnerId: input.learnerId,
          tutorSessionId: session.tutorSessionId,
          role: "user",
          content: input.message,
          widgetSnapshot: session.scopeType === "lesson" ? (input.widgetSnapshot ?? null) : null,
          escalatedFromSimplerView: input.escalatedFromSimplerView ?? false,
          ragChunks: localRagChunks.length > 0 ? localRagChunks : null,
          now: deps.clock.now(),
        });
        workingHistory.push(savedUser);
        userMessagePersisted = true;
        latestUserMessageText = undefined;
      };

      for (let step = 0; step < TUTOR_MAX_TOOL_LOOP_STEPS; step += 1) {
        if (input.signal?.aborted) {
          yield {
            type: "error",
            code: "aborted",
            message: "Response cancelled.",
            retryable: true,
          };
          return;
        }

        const wireMessages = buildTutorMessages({
          scopeType: session.scopeType,
          contextPrefix: input.contextPrefix,
          frozenMemorySnapshot: session.frozenMemorySnapshot,
          rolloverSummary: session.rolloverSummary,
          history: workingHistory,
          latestUserMessage: latestUserMessageText,
          widgetSnapshot:
            latestUserMessageText !== undefined && session.scopeType === "lesson"
              ? (input.widgetSnapshot ?? null)
              : null,
          escalatedFromSimplerView:
            latestUserMessageText !== undefined ? input.escalatedFromSimplerView : false,
          modeHint: input.modeHint,
          ragChunks: localRagChunks,
          activeTurnHistoryIndex: userMessagePersisted ? initialHistoryLength : undefined,
        });

        let completedEvent: {
          content: string | null;
          reasoningContent: string | null;
          toolCalls: TutorToolCall[];
          finishReason: string | null;
          usage: TutorUsage | null;
        } | null = null;

        try {
          for await (const ev of deps.model.streamCompletion({
            messages: wireMessages,
            tools,
            maxCompletionTokens,
            signal: input.signal,
            telemetry: {
              purpose: step === 0 ? "tutor_turn" : "tutor_tool_step",
              turnIndex: session.learnerTurnCount + 1,
            },
          })) {
            if (ev.type === "thinking_started") {
              yield { type: "status", phase: "thinking" };
            } else if (ev.type === "content_delta") {
              if (!streamedAnyText) {
                yield { type: "status", phase: "streaming" };
                streamedAnyText = true;
              }
              yield { type: "delta", text: ev.text };
            } else if (ev.type === "completed") {
              completedEvent = ev;
            }
          }
        } catch (error) {
          if (error instanceof LithosAiError && error.kind === "insufficient_quota") {
            try {
              await deps.onBillingQuotaExhausted?.(error);
            } catch {
              // Ensure the learner still receives a calm error event even if latch write fails.
            }
          }
          const uiError = toUserFacingError(error);
          yield { type: "error", ...uiError };
          return;
        }

        if (!completedEvent) {
          yield {
            type: "error",
            code: "incomplete_stream",
            message: "The Tutor stream ended unexpectedly. Please retry.",
            retryable: true,
          };
          return;
        }

        if (completedEvent.usage) {
          latestUsage = completedEvent.usage;
          try {
            await deps.onUsageRecorded?.(
              completedEvent.usage,
              computeLithosAiCostMicroUsd(completedEvent.usage),
            );
          } catch {
            // Spend accounting never disrupts an active Tutor turn.
          }
        }

        const hasContent =
          typeof completedEvent.content === "string" && completedEvent.content.trim().length > 0;
        const hasToolCalls = completedEvent.toolCalls.length > 0;

        // Safe empty finish_reason === "length": do NOT persist runaway empty reasoning.
        if (completedEvent.finishReason === "length" && !hasContent && !hasToolCalls) {
          yield {
            type: "error",
            code: "length_truncated_empty",
            message: buildQuotaErrorBanner("length_truncated_empty", null).message,
            retryable: true,
          };
          return;
        }

        await persistUserMessageIfNeeded();

        const mergedCitations = deduplicateCitations([
          ...localRagCitations,
          ...(searchExecutor ? searchExecutor.getLiveCitations() : []),
        ]);
        const isFinalAssistantMessage = !hasToolCalls;

        const assistantSaved = await deps.repo.appendMessage({
          learnerId: input.learnerId,
          tutorSessionId: session.tutorSessionId,
          role: "assistant",
          content: completedEvent.content,
          reasoningContent: completedEvent.reasoningContent,
          toolCalls: hasToolCalls ? completedEvent.toolCalls : null,
          citations: isFinalAssistantMessage ? mergedCitations : [],
          finishReason: completedEvent.finishReason,
          promptTokens: completedEvent.usage?.promptTokens ?? null,
          cachedTokens: completedEvent.usage?.cachedTokens ?? null,
          completionTokens: completedEvent.usage?.completionTokens ?? null,
          reasoningTokens: completedEvent.usage?.reasoningTokens ?? null,
          estimatedCostMicroUsd: computeCostOrNull(completedEvent.usage),
          now: deps.clock.now(),
        });
        workingHistory.push(assistantSaved);

        if (hasToolCalls) {
          yield { type: "status", phase: "running_tool" };
          for (const toolCall of completedEvent.toolCalls) {
            let toolPayload: Record<string, unknown>;
            if (isSearchToolName(toolCall.function.name) && searchExecutor) {
              const searchOutcome = await searchExecutor.execute(
                toolCall.function.name,
                toolCall.function.arguments,
              );
              toolPayload = { ...searchOutcome };
            } else {
              const validation = parseAndValidateWidgetToolCall(
                toolCall.function.name,
                toolCall.function.arguments,
                input.validTargets,
                session.scopeType,
              );
              if (validation.ok) {
                const label = describeWidgetCommand(validation.command);
                yield {
                  type: "widget_command",
                  callId: toolCall.id,
                  command: validation.command,
                  label,
                };
                toolPayload = { ok: true, applied: true, label, command: validation.command };
              } else {
                toolPayload = {
                  ok: false,
                  applied: false,
                  errorCode: validation.errorCode,
                  message: validation.message,
                };
              }
            }
            const toolSaved = await deps.repo.appendMessage({
              learnerId: input.learnerId,
              tutorSessionId: session.tutorSessionId,
              role: "tool",
              content: JSON.stringify(toolPayload),
              toolCallId: toolCall.id,
              now: deps.clock.now(),
            });
            workingHistory.push(toolSaved);
          }
          continue;
        }

        // Emit grounded citations & calm fallback notice before completing the turn.
        const activeFallbackNotice =
          searchExecutor?.getFallbackNotice() ?? ragFallbackNotice ?? null;
        if (mergedCitations.length > 0 || activeFallbackNotice !== null) {
          yield {
            type: "citations",
            citations: mergedCitations,
            fallbackNotice: activeFallbackNotice,
          };
        }

        // Final assistant turn completed (stop or partial length truncation).
        const nextTurnCount = session.learnerTurnCount + 1;
        const nextPromptTokens = latestUsage?.promptTokens ?? session.lastPromptTokens;
        const finishTime = deps.clock.now();

        await deps.repo.updateSessionCounters({
          learnerId: input.learnerId,
          tutorSessionId: session.tutorSessionId,
          learnerTurnCount: nextTurnCount,
          lastPromptTokens: nextPromptTokens,
          lastActivityAt: finishTime,
        });

        let rolledOverToSessionId: string | undefined;
        let rolloverSummary: string | undefined;
        if (shouldRolloverSession(nextTurnCount, nextPromptTokens)) {
          rolloverSummary = buildDeterministicRolloverSummary(
            workingHistory,
            session.rolloverSummary,
          );
          const freshMemory = await deps.loadMemorySnapshot(input.learnerId, finishTime);
          const rolled = await deps.repo.rolloverSessionAndPruneReasoning({
            learnerId: input.learnerId,
            oldSessionId: session.tutorSessionId,
            rolloverSummary,
            newFrozenMemorySnapshot: freshMemory,
            now: finishTime,
          });
          rolledOverToSessionId = rolled.newSession.tutorSessionId;
        }

        yield {
          type: "completed",
          sessionId: session.tutorSessionId,
          messageId: assistantSaved.tutorMessageId,
          finishReason: completedEvent.finishReason,
          truncated: completedEvent.finishReason === "length",
          usage: latestUsage,
          learnerTurnCount: nextTurnCount,
          ...(rolledOverToSessionId ? { rolledOverToSessionId } : {}),
          ...(rolloverSummary ? { rolloverSummary } : {}),
        };
        return;
      }

      yield {
        type: "error",
        code: "tool_loop_limit_exceeded",
        message:
          "The Tutor paused after several Widget steps. Ask a follow-up question to continue.",
        retryable: true,
      };
    },
  };
}
