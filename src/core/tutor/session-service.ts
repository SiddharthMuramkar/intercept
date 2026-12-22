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
import type { TutorModelPort, TutorToolCall, TutorUsage } from "@/core/ports/tutor-model";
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
  readonly maxCompletionTokens?: number;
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
        code: "tutor_unavailable",
        message: "The Tutor is temporarily unavailable. Lessons and Tests remain fully available.",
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
      const tools = buildWidgetToolSchemas(session.scopeType);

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
          modeHint: latestUserMessageText !== undefined ? input.modeHint : undefined,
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
        }

        const hasContent =
          typeof completedEvent.content === "string" && completedEvent.content.trim().length > 0;
        const hasToolCalls = completedEvent.toolCalls.length > 0;

        // Safe empty finish_reason === "length": do NOT persist runaway empty reasoning.
        if (completedEvent.finishReason === "length" && !hasContent && !hasToolCalls) {
          yield {
            type: "error",
            code: "length_truncated_empty",
            message:
              "The Tutor ran out of thinking budget before answering. Click Retry to try a more focused pass.",
            retryable: true,
          };
          return;
        }

        await persistUserMessageIfNeeded();

        const assistantSaved = await deps.repo.appendMessage({
          learnerId: input.learnerId,
          tutorSessionId: session.tutorSessionId,
          role: "assistant",
          content: completedEvent.content,
          reasoningContent: completedEvent.reasoningContent,
          toolCalls: hasToolCalls ? completedEvent.toolCalls : null,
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
            const validation = parseAndValidateWidgetToolCall(
              toolCall.function.name,
              toolCall.function.arguments,
              input.validTargets,
              session.scopeType,
            );
            let toolPayload: Record<string, unknown>;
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
