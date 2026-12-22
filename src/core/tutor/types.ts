import type { TutorToolCall, TutorUsage } from "@/core/ports/tutor-model";
import { parseStoredCitations } from "@/core/rag/citations";
import type { RagPromptChunk, RetrievalFallbackNotice, TutorCitation } from "@/core/rag/types";
import type { TutorWidgetCommand, WidgetStateSnapshot } from "@/widgets/contract";

export type TutorScopeType = "lesson" | "test_debrief" | "drill_debrief" | "mock_debrief";
export type TutorSessionStatus = "active" | "closed" | "rolled_over";
export type TutorExtractionStatus = "pending" | "queued" | "completed" | "skipped" | "failed";
export type TutorModeHint = "auto" | "explain";
export type MemoryStalenessBucket = "due_now" | "due_soon" | "fresh";

export interface TutorSessionScope {
  readonly scopeType: TutorScopeType;
  readonly lessonId?: string | null;
  readonly attemptId?: string | null;
  readonly drillId?: string | null;
  readonly drillItemId?: string | null;
  readonly mockSessionId?: string | null;
}

export interface TutorSessionRecord {
  readonly tutorSessionId: string;
  readonly learnerId: string;
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly attemptId: string | null;
  readonly drillId: string | null;
  readonly drillItemId: string | null;
  readonly mockSessionId: string | null;
  readonly status: TutorSessionStatus;
  readonly supersededBySessionId: string | null;
  readonly rolloverSummary: string | null;
  readonly frozenMemorySnapshot: string;
  readonly learnerTurnCount: number;
  readonly lastPromptTokens: number;
  readonly reasoningPrunedAt: Date | null;
  readonly extractionStatus: TutorExtractionStatus;
  readonly extractionSkipReason: string | null;
  readonly lastActivityAt: Date;
  readonly closedAt: Date | null;
  readonly createdAt: Date;
}

export interface TutorMessageRecord {
  readonly tutorMessageId: string;
  readonly tutorSessionId: string;
  readonly learnerId: string;
  readonly seq: number;
  readonly role: "user" | "assistant" | "tool";
  readonly content: string | null;
  /** SERVER-ONLY: never include in client DTOs or SSE payloads. */
  readonly reasoningContent: string | null;
  readonly toolCalls: readonly TutorToolCall[] | null;
  readonly toolCallId: string | null;
  readonly widgetSnapshot: WidgetStateSnapshot | null;
  readonly escalatedFromSimplerView: boolean;
  readonly ragChunks?: readonly RagPromptChunk[] | null;
  readonly citations: readonly unknown[];
  readonly finishReason: string | null;
  readonly promptTokens: number | null;
  readonly cachedTokens: number | null;
  readonly completionTokens: number | null;
  readonly reasoningTokens: number | null;
  readonly estimatedCostMicroUsd: bigint | null;
  readonly createdAt: Date;
}

/** Client-safe message DTO — strictly omits `reasoningContent`. */
export interface PublicTutorMessage {
  readonly tutorMessageId: string;
  readonly seq: number;
  readonly role: "user" | "assistant" | "tool";
  readonly content: string | null;
  readonly escalatedFromSimplerView: boolean;
  readonly citations: readonly TutorCitation[];
  readonly finishReason: string | null;
  readonly truncated: boolean;
  readonly createdAt: string;
}

/** Client-safe session DTO — strictly omits internal reasoning state. */
export interface PublicTutorSession {
  readonly tutorSessionId: string;
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly attemptId: string | null;
  readonly drillId: string | null;
  readonly drillItemId: string | null;
  readonly status: TutorSessionStatus;
  readonly rolloverSummary: string | null;
  readonly learnerTurnCount: number;
  readonly lastPromptTokens: number;
  readonly lastActivityAt: string;
}

export type TutorClientStreamEvent =
  | {
      readonly type: "session";
      readonly sessionId: string;
      readonly scopeType: TutorScopeType;
      readonly status: TutorSessionStatus;
      readonly learnerTurnCount: number;
      readonly rolloverFromSessionId?: string;
      readonly rolloverSummary?: string;
    }
  | {
      readonly type: "status";
      readonly phase: "thinking" | "running_tool" | "streaming";
    }
  | {
      readonly type: "delta";
      readonly text: string;
    }
  | {
      readonly type: "widget_command";
      readonly callId: string;
      readonly command: TutorWidgetCommand;
      readonly label: string;
    }
  | {
      readonly type: "citations";
      readonly citations: readonly TutorCitation[];
      readonly fallbackNotice: RetrievalFallbackNotice | null;
    }
  | {
      readonly type: "completed";
      readonly sessionId: string;
      readonly messageId: string | null;
      readonly finishReason: string | null;
      readonly truncated: boolean;
      readonly usage: TutorUsage | null;
      readonly learnerTurnCount: number;
      readonly rolledOverToSessionId?: string;
      readonly rolloverSummary?: string;
    }
  | {
      readonly type: "error";
      readonly code: string;
      readonly message: string;
      readonly retryable: boolean;
    };

export function toPublicTutorSession(session: TutorSessionRecord): PublicTutorSession {
  return {
    tutorSessionId: session.tutorSessionId,
    scopeType: session.scopeType,
    lessonId: session.lessonId,
    attemptId: session.attemptId,
    drillId: session.drillId,
    drillItemId: session.drillItemId,
    status: session.status,
    rolloverSummary: session.rolloverSummary,
    learnerTurnCount: session.learnerTurnCount,
    lastPromptTokens: session.lastPromptTokens,
    lastActivityAt: session.lastActivityAt.toISOString(),
  };
}

export function toPublicTutorMessages(
  messages: readonly TutorMessageRecord[],
): PublicTutorMessage[] {
  return messages
    .filter((m) => m.role === "user" || (m.role === "assistant" && m.content !== null))
    .map((m) => ({
      tutorMessageId: m.tutorMessageId,
      seq: m.seq,
      role: m.role,
      content: m.content,
      escalatedFromSimplerView: m.escalatedFromSimplerView,
      citations: parseStoredCitations(m.citations),
      finishReason: m.finishReason,
      truncated: m.finishReason === "length",
      createdAt: m.createdAt.toISOString(),
    }));
}
