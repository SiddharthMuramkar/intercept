import type { TutorToolCall } from "@/core/ports/tutor-model";
import type { RagPromptChunk } from "@/core/rag/types";
import type { WidgetStateSnapshot } from "@/widgets/contract";
import type {
  TutorMessageRecord,
  TutorScopeType,
  TutorSessionRecord,
  TutorSessionScope,
} from "./types";

export interface CreateTutorSessionInput {
  readonly learnerId: string;
  readonly scope: TutorSessionScope;
  readonly frozenMemorySnapshot: string;
  readonly rolloverSummary?: string | null;
  readonly now: Date;
}

export interface AppendTutorMessageInput {
  readonly learnerId: string;
  readonly tutorSessionId: string;
  readonly role: "user" | "assistant" | "tool";
  readonly content: string | null;
  readonly reasoningContent?: string | null;
  readonly toolCalls?: readonly TutorToolCall[] | null;
  readonly toolCallId?: string | null;
  readonly widgetSnapshot?: WidgetStateSnapshot | null;
  readonly escalatedFromSimplerView?: boolean;
  readonly ragChunks?: readonly RagPromptChunk[] | null;
  readonly citations?: readonly unknown[];
  readonly finishReason?: string | null;
  readonly promptTokens?: number | null;
  readonly cachedTokens?: number | null;
  readonly completionTokens?: number | null;
  readonly reasoningTokens?: number | null;
  readonly estimatedCostMicroUsd?: bigint | null;
  readonly now: Date;
}

export interface RolloverTutorSessionInput {
  readonly learnerId: string;
  readonly oldSessionId: string;
  readonly rolloverSummary: string;
  readonly newFrozenMemorySnapshot: string;
  readonly now: Date;
}

export interface RolloverTutorSessionResult {
  readonly oldSession: TutorSessionRecord;
  readonly newSession: TutorSessionRecord;
}

export interface TutorSessionRepository {
  getSessionById(learnerId: string, tutorSessionId: string): Promise<TutorSessionRecord | null>;
  getActiveSessionForScope(
    learnerId: string,
    scope: TutorSessionScope,
  ): Promise<TutorSessionRecord | null>;
  createSession(input: CreateTutorSessionInput): Promise<TutorSessionRecord>;
  appendMessage(input: AppendTutorMessageInput): Promise<TutorMessageRecord>;
  listMessagesForSession(learnerId: string, tutorSessionId: string): Promise<TutorMessageRecord[]>;
  updateSessionCounters(input: {
    readonly learnerId: string;
    readonly tutorSessionId: string;
    readonly learnerTurnCount: number;
    readonly lastPromptTokens: number;
    readonly lastActivityAt: Date;
  }): Promise<TutorSessionRecord | null>;
  closeSessionAndPruneReasoning(
    learnerId: string,
    tutorSessionId: string,
    now: Date,
  ): Promise<TutorSessionRecord | null>;
  rolloverSessionAndPruneReasoning(
    input: RolloverTutorSessionInput,
  ): Promise<RolloverTutorSessionResult>;
  closeOtherActiveLessonSessions?(
    learnerId: string,
    keepLessonId: string,
    now: Date,
  ): Promise<number>;
  pruneInactiveReasoning(learnerId: string, cutoff: Date, now: Date): Promise<number>;
}

export function scopeMatchesRow(
  scope: TutorSessionScope,
  row: {
    scopeType: TutorScopeType;
    lessonId: string | null;
    attemptId: string | null;
    drillId: string | null;
    drillItemId: string | null;
    mockSessionId: string | null;
  },
): boolean {
  if (scope.scopeType !== row.scopeType) return false;
  if (scope.scopeType === "lesson") return (scope.lessonId ?? null) === row.lessonId;
  if (scope.scopeType === "test_debrief") return (scope.attemptId ?? null) === row.attemptId;
  if (scope.scopeType === "drill_debrief") {
    return (
      (scope.drillId ?? null) === row.drillId && (scope.drillItemId ?? null) === row.drillItemId
    );
  }
  return (scope.mockSessionId ?? null) === row.mockSessionId;
}
