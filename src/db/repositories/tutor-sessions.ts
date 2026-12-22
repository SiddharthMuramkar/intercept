import { and, asc, desc, eq, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { retrievability } from "@/core/memory/fsrs-review";
import { classifyMasteryBand } from "@/core/memory/mastery-band";
import { isMisconceptionOpen, type MisconceptionStatus } from "@/core/memory/misconception-machine";
import type { TutorToolCall } from "@/core/ports/tutor-model";
import type { RagPromptChunk } from "@/core/rag/types";
import { buildFrozenLearnerMemorySnapshot } from "@/core/tutor/prompt-builder";
import type {
  AppendTutorMessageInput,
  CreateTutorSessionInput,
  RolloverTutorSessionInput,
  RolloverTutorSessionResult,
  TutorSessionRepository,
} from "@/core/tutor/repository";
import type {
  TutorExtractionStatus,
  TutorMessageRecord,
  TutorScopeType,
  TutorSessionRecord,
  TutorSessionScope,
  TutorSessionStatus,
} from "@/core/tutor/types";
import type { AppDb } from "@/db/client";
import { loadReadinessContextTx } from "@/db/repositories/readiness";
import { type AppTransaction, withLearnerTx } from "@/db/rls";
import {
  learnerConceptState,
  learnerEpisodes,
  learnerMisconceptions,
  misconceptions,
  tutorMessages,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";
import type { WidgetStateSnapshot } from "@/widgets/contract";
import type { ExtractionReason } from "@/worker/queues";

export interface SessionExtractionEnqueueHook {
  enqueueInTx(
    tx: AppTransaction,
    input: {
      readonly learnerId: string;
      readonly tutorSessionId: string;
      readonly reason: ExtractionReason;
    },
  ): Promise<{ readonly enqueued: boolean; readonly jobId: string | null }>;
}

function mapSessionRow(row: typeof tutorSessions.$inferSelect): TutorSessionRecord {
  return {
    tutorSessionId: row.tutorSessionId,
    learnerId: row.learnerId,
    scopeType: row.scopeType as TutorScopeType,
    lessonId: row.lessonId,
    attemptId: row.attemptId,
    drillId: row.drillId,
    drillItemId: row.drillItemId,
    mockSessionId: row.mockSessionId,
    status: row.status as TutorSessionStatus,
    supersededBySessionId: row.supersededBySessionId,
    rolloverSummary: row.rolloverSummary,
    frozenMemorySnapshot: row.frozenMemorySnapshot,
    learnerTurnCount: row.learnerTurnCount,
    lastPromptTokens: row.lastPromptTokens,
    reasoningPrunedAt: row.reasoningPrunedAt,
    extractionStatus: row.extractionStatus as TutorExtractionStatus,
    extractionSkipReason: row.extractionSkipReason,
    lastActivityAt: row.lastActivityAt,
    closedAt: row.closedAt,
    createdAt: row.createdAt,
  };
}

function mapMessageRow(row: typeof tutorMessages.$inferSelect): TutorMessageRecord {
  return {
    tutorMessageId: row.tutorMessageId,
    tutorSessionId: row.tutorSessionId,
    learnerId: row.learnerId,
    seq: row.seq,
    role: row.role as TutorMessageRecord["role"],
    content: row.content,
    reasoningContent: row.reasoningContent,
    toolCalls: Array.isArray(row.toolCalls) ? (row.toolCalls as TutorToolCall[]) : null,
    toolCallId: row.toolCallId,
    widgetSnapshot: (row.widgetSnapshot as WidgetStateSnapshot | null) ?? null,
    escalatedFromSimplerView: row.escalatedFromSimplerView,
    ragChunks: Array.isArray(row.ragChunks) ? (row.ragChunks as RagPromptChunk[]) : null,
    citations: Array.isArray(row.citations) ? row.citations : [],
    finishReason: row.finishReason,
    promptTokens: row.promptTokens,
    cachedTokens: row.cachedTokens,
    completionTokens: row.completionTokens,
    reasoningTokens: row.reasoningTokens,
    estimatedCostMicroUsd: row.estimatedCostMicroUsd,
    createdAt: row.createdAt,
  };
}

function scopeWhere(learnerId: string, scope: TutorSessionScope) {
  const scopeClause =
    scope.scopeType === "lesson"
      ? scope.lessonId
        ? eq(tutorSessions.lessonId, scope.lessonId)
        : isNull(tutorSessions.lessonId)
      : scope.scopeType === "test_debrief"
        ? scope.attemptId
          ? eq(tutorSessions.attemptId, scope.attemptId)
          : isNull(tutorSessions.attemptId)
        : scope.scopeType === "drill_debrief"
          ? and(
              scope.drillId
                ? eq(tutorSessions.drillId, scope.drillId)
                : isNull(tutorSessions.drillId),
              scope.drillItemId
                ? eq(tutorSessions.drillItemId, scope.drillItemId)
                : isNull(tutorSessions.drillItemId),
            )
          : scope.mockSessionId
            ? eq(tutorSessions.mockSessionId, scope.mockSessionId)
            : isNull(tutorSessions.mockSessionId);

  return and(
    eq(tutorSessions.learnerId, learnerId),
    eq(tutorSessions.scopeType, scope.scopeType),
    scopeClause,
    eq(tutorSessions.status, "active"),
  );
}

export function createPostgresTutorRepository(
  db: AppDb,
  options: { readonly enqueueExtraction?: SessionExtractionEnqueueHook } = {},
): TutorSessionRepository {
  return {
    async getSessionById(learnerId, tutorSessionId) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const [row] = await tx
          .select()
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, learnerId),
              eq(tutorSessions.tutorSessionId, tutorSessionId),
            ),
          )
          .limit(1);
        return row ? mapSessionRow(row) : null;
      });
    },

    async getActiveSessionForScope(learnerId, scope) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const [row] = await tx
          .select()
          .from(tutorSessions)
          .where(scopeWhere(learnerId, scope))
          .orderBy(desc(tutorSessions.lastActivityAt))
          .limit(1);
        return row ? mapSessionRow(row) : null;
      });
    },

    async createSession(input: CreateTutorSessionInput) {
      return withLearnerTx(db, input.learnerId, async (tx) => {
        const [row] = await tx
          .insert(tutorSessions)
          .values({
            learnerId: input.learnerId,
            scopeType: input.scope.scopeType,
            lessonId: input.scope.lessonId ?? null,
            attemptId: input.scope.attemptId ?? null,
            drillId: input.scope.drillId ?? null,
            drillItemId: input.scope.drillItemId ?? null,
            mockSessionId: input.scope.mockSessionId ?? null,
            frozenMemorySnapshot: input.frozenMemorySnapshot,
            rolloverSummary: input.rolloverSummary ?? null,
            lastActivityAt: input.now,
            createdAt: input.now,
          })
          .returning();
        if (!row) {
          throw new Error("tutor_sessions insert returned no row");
        }
        return mapSessionRow(row);
      });
    },

    async appendMessage(input: AppendTutorMessageInput) {
      return withLearnerTx(db, input.learnerId, async (tx) => {
        // Lock the parent session row so concurrent appends serialize seq allocation.
        const [session] = await tx
          .select({ tutorSessionId: tutorSessions.tutorSessionId })
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, input.learnerId),
              eq(tutorSessions.tutorSessionId, input.tutorSessionId),
            ),
          )
          .for("update")
          .limit(1);
        if (!session) {
          throw new Error(`Tutor session ${input.tutorSessionId} not found for Learner`);
        }

        const seqResult = await tx.execute<{ next_seq: number }>(
          sql`SELECT COALESCE(MAX(seq), 0)::int + 1 AS next_seq
              FROM tutor_messages
              WHERE tutor_session_id = ${input.tutorSessionId}`,
        );
        const nextSeq = seqResult.rows[0]?.next_seq ?? 1;

        const [inserted] = await tx
          .insert(tutorMessages)
          .values({
            tutorSessionId: input.tutorSessionId,
            learnerId: input.learnerId,
            seq: nextSeq,
            role: input.role,
            content: input.content,
            reasoningContent: input.reasoningContent ?? null,
            toolCalls: input.toolCalls ? [...input.toolCalls] : null,
            toolCallId: input.toolCallId ?? null,
            widgetSnapshot: input.widgetSnapshot ?? null,
            escalatedFromSimplerView: input.escalatedFromSimplerView ?? false,
            ragChunks: input.ragChunks ? [...input.ragChunks] : null,
            citations: input.citations ? [...input.citations] : [],
            finishReason: input.finishReason ?? null,
            promptTokens: input.promptTokens ?? null,
            cachedTokens: input.cachedTokens ?? null,
            completionTokens: input.completionTokens ?? null,
            reasoningTokens: input.reasoningTokens ?? null,
            estimatedCostMicroUsd: input.estimatedCostMicroUsd ?? null,
            createdAt: input.now,
          })
          .returning();
        if (!inserted) {
          throw new Error("tutor_messages insert returned no row");
        }
        return mapMessageRow(inserted);
      });
    },

    async listMessagesForSession(learnerId, tutorSessionId) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const rows = await tx
          .select()
          .from(tutorMessages)
          .where(
            and(
              eq(tutorMessages.learnerId, learnerId),
              eq(tutorMessages.tutorSessionId, tutorSessionId),
            ),
          )
          .orderBy(asc(tutorMessages.seq));
        return rows.map(mapMessageRow);
      });
    },

    async updateSessionCounters(input) {
      return withLearnerTx(db, input.learnerId, async (tx) => {
        const [row] = await tx
          .update(tutorSessions)
          .set({
            learnerTurnCount: input.learnerTurnCount,
            lastPromptTokens: input.lastPromptTokens,
            lastActivityAt: input.lastActivityAt,
          })
          .where(
            and(
              eq(tutorSessions.learnerId, input.learnerId),
              eq(tutorSessions.tutorSessionId, input.tutorSessionId),
            ),
          )
          .returning();
        return row ? mapSessionRow(row) : null;
      });
    },

    async closeSessionAndPruneReasoning(learnerId, tutorSessionId, now) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const [existing] = await tx
          .select()
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, learnerId),
              eq(tutorSessions.tutorSessionId, tutorSessionId),
            ),
          )
          .for("update")
          .limit(1);
        if (!existing) {
          return null;
        }

        await tx
          .update(tutorMessages)
          .set({ reasoningContent: null })
          .where(
            and(
              eq(tutorMessages.learnerId, learnerId),
              eq(tutorMessages.tutorSessionId, tutorSessionId),
            ),
          );

        const [updated] = await tx
          .update(tutorSessions)
          .set({
            status: existing.status === "rolled_over" ? "rolled_over" : "closed",
            closedAt: existing.closedAt ?? now,
            reasoningPrunedAt: existing.reasoningPrunedAt ?? now,
            lastActivityAt: now,
          })
          .where(
            and(
              eq(tutorSessions.learnerId, learnerId),
              eq(tutorSessions.tutorSessionId, tutorSessionId),
            ),
          )
          .returning();

        if (updated && options.enqueueExtraction) {
          await options.enqueueExtraction.enqueueInTx(tx, {
            learnerId,
            tutorSessionId,
            reason: existing.scopeType === "lesson" ? "explicit_close" : "debrief_close",
          });
        }

        return updated ? mapSessionRow(updated) : null;
      });
    },

    async rolloverSessionAndPruneReasoning(
      input: RolloverTutorSessionInput,
    ): Promise<RolloverTutorSessionResult> {
      return withLearnerTx(db, input.learnerId, async (tx) => {
        const [oldRow] = await tx
          .select()
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, input.learnerId),
              eq(tutorSessions.tutorSessionId, input.oldSessionId),
            ),
          )
          .for("update")
          .limit(1);
        if (!oldRow) {
          throw new Error(`Cannot roll over missing Tutor session ${input.oldSessionId}`);
        }

        if (oldRow.supersededBySessionId) {
          const [existingSuccessor] = await tx
            .select()
            .from(tutorSessions)
            .where(
              and(
                eq(tutorSessions.learnerId, input.learnerId),
                eq(tutorSessions.tutorSessionId, oldRow.supersededBySessionId),
              ),
            )
            .limit(1);
          if (existingSuccessor) {
            return {
              oldSession: mapSessionRow(oldRow),
              newSession: mapSessionRow(existingSuccessor),
            };
          }
        }

        const [newRow] = await tx
          .insert(tutorSessions)
          .values({
            learnerId: input.learnerId,
            scopeType: oldRow.scopeType,
            lessonId: oldRow.lessonId,
            attemptId: oldRow.attemptId,
            drillId: oldRow.drillId,
            drillItemId: oldRow.drillItemId,
            mockSessionId: oldRow.mockSessionId,
            frozenMemorySnapshot: input.newFrozenMemorySnapshot,
            rolloverSummary: input.rolloverSummary,
            lastActivityAt: input.now,
            createdAt: input.now,
          })
          .returning();
        if (!newRow) {
          throw new Error("tutor_sessions rollover insert returned no row");
        }

        await tx
          .update(tutorMessages)
          .set({ reasoningContent: null })
          .where(
            and(
              eq(tutorMessages.learnerId, input.learnerId),
              eq(tutorMessages.tutorSessionId, oldRow.tutorSessionId),
            ),
          );

        const [updatedOld] = await tx
          .update(tutorSessions)
          .set({
            status: "rolled_over",
            supersededBySessionId: newRow.tutorSessionId,
            closedAt: oldRow.closedAt ?? input.now,
            reasoningPrunedAt: oldRow.reasoningPrunedAt ?? input.now,
            lastActivityAt: input.now,
          })
          .where(
            and(
              eq(tutorSessions.learnerId, input.learnerId),
              eq(tutorSessions.tutorSessionId, oldRow.tutorSessionId),
            ),
          )
          .returning();
        if (!updatedOld) {
          throw new Error("tutor_sessions rollover update returned no row");
        }

        if (options.enqueueExtraction) {
          await options.enqueueExtraction.enqueueInTx(tx, {
            learnerId: input.learnerId,
            tutorSessionId: oldRow.tutorSessionId,
            reason: "rollover",
          });
        }

        return {
          oldSession: mapSessionRow(updatedOld),
          newSession: mapSessionRow(newRow),
        };
      });
    },

    async closeOtherActiveLessonSessions(learnerId, keepLessonId, now) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const others = await tx
          .select({ tutorSessionId: tutorSessions.tutorSessionId })
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, learnerId),
              eq(tutorSessions.scopeType, "lesson"),
              eq(tutorSessions.status, "active"),
              ne(tutorSessions.lessonId, keepLessonId),
            ),
          )
          .for("update");

        if (others.length === 0) {
          return 0;
        }
        const ids = others.map((o) => o.tutorSessionId);
        await tx
          .update(tutorMessages)
          .set({ reasoningContent: null })
          .where(
            and(eq(tutorMessages.learnerId, learnerId), inArray(tutorMessages.tutorSessionId, ids)),
          );
        await tx
          .update(tutorSessions)
          .set({
            status: "closed",
            closedAt: now,
            reasoningPrunedAt: now,
            lastActivityAt: now,
          })
          .where(
            and(eq(tutorSessions.learnerId, learnerId), inArray(tutorSessions.tutorSessionId, ids)),
          );

        if (options.enqueueExtraction) {
          for (const tutorSessionId of ids) {
            await options.enqueueExtraction.enqueueInTx(tx, {
              learnerId,
              tutorSessionId,
              reason: "lesson_switch",
            });
          }
        }
        return ids.length;
      });
    },

    async pruneInactiveReasoning(learnerId, cutoff, now) {
      return withLearnerTx(db, learnerId, async (tx) => {
        const staleSessions = await tx
          .select({ tutorSessionId: tutorSessions.tutorSessionId })
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.learnerId, learnerId),
              isNull(tutorSessions.reasoningPrunedAt),
              lt(tutorSessions.lastActivityAt, cutoff),
            ),
          );
        if (staleSessions.length === 0) {
          return 0;
        }
        const ids = staleSessions.map((s) => s.tutorSessionId);
        await tx
          .update(tutorMessages)
          .set({ reasoningContent: null })
          .where(
            and(eq(tutorMessages.learnerId, learnerId), inArray(tutorMessages.tutorSessionId, ids)),
          );
        await tx
          .update(tutorSessions)
          .set({ reasoningPrunedAt: now })
          .where(
            and(eq(tutorSessions.learnerId, learnerId), inArray(tutorSessions.tutorSessionId, ids)),
          );
        return ids.length;
      });
    },
  };
}

/**
 * Loads the Learner's current Layer 1–4 memory under RLS and freezes it
 * into a deterministic sorted-key snapshot with coarse staleness buckets.
 */
export async function loadFrozenLearnerMemorySnapshot(
  db: AppDb,
  learnerId: string,
  now: Date,
): Promise<string> {
  return withLearnerTx(db, learnerId, async (tx) => {
    const conceptRows = await tx
      .select()
      .from(learnerConceptState)
      .where(eq(learnerConceptState.learnerId, learnerId));

    const misconceptionRows = await tx
      .select({
        code: learnerMisconceptions.code,
        status: learnerMisconceptions.status,
        evidenceSource: learnerMisconceptions.evidenceSource,
        observationCount: learnerMisconceptions.observationCount,
        title: misconceptions.title,
        conceptId: misconceptions.conceptId,
      })
      .from(learnerMisconceptions)
      .innerJoin(misconceptions, eq(misconceptions.code, learnerMisconceptions.code))
      .where(eq(learnerMisconceptions.learnerId, learnerId));

    const summaryRows = await tx
      .select({
        scopeType: tutorSessionSummaries.scopeType,
        lessonId: tutorSessionSummaries.lessonId,
        summaryText: tutorSessionSummaries.summaryText,
        recommendedNext: tutorSessionSummaries.recommendedNext,
      })
      .from(tutorSessionSummaries)
      .where(eq(tutorSessionSummaries.learnerId, learnerId))
      .orderBy(desc(tutorSessionSummaries.endedAt))
      .limit(2);

    const episodeRows = await tx
      .select({
        episodeKind: learnerEpisodes.episodeKind,
        conceptId: learnerEpisodes.conceptId,
        summary: learnerEpisodes.summary,
      })
      .from(learnerEpisodes)
      .where(eq(learnerEpisodes.learnerId, learnerId))
      .orderBy(desc(learnerEpisodes.createdAt))
      .limit(4);

    const readinessCtx = await loadReadinessContextTx(tx, learnerId, now);

    const blockedConceptIds = new Set<string>();
    for (const row of misconceptionRows) {
      if (isMisconceptionOpen(row.status as MisconceptionStatus)) {
        blockedConceptIds.add(row.conceptId);
      }
    }

    const conceptsInput = await Promise.all(
      conceptRows.map(async (row) => {
        const r =
          row.reps === 0
            ? 0
            : await retrievability(
                {
                  stability: row.stability,
                  stabilityFast: row.stabilityFast,
                  difficulty: row.difficulty,
                  reps: row.reps,
                  lastReviewAt: row.lastReviewAt,
                },
                now,
              );
        return {
          conceptId: row.conceptId,
          band: classifyMasteryBand({
            reps: row.reps,
            accuracyEma: row.accuracyEma,
            retrievability: r,
            stability: row.stability,
            transferCount: row.transferCount,
            misconceptionBlocked: blockedConceptIds.has(row.conceptId),
          }),
          dueAt: row.dueAt,
          retrievability: r,
        };
      }),
    );

    return buildFrozenLearnerMemorySnapshot({
      now,
      concepts: conceptsInput,
      misconceptions: misconceptionRows.map((m) => ({
        code: m.code,
        title: m.title,
        status: m.status,
        evidenceSource: m.evidenceSource,
        observationCount: m.observationCount,
      })),
      readiness: {
        score: readinessCtx.snapshot.latestScore,
        coverageLabel: readinessCtx.snapshot.coverage.label,
        isStale: readinessCtx.snapshot.staleness.isStale,
        staleReasons: readinessCtx.snapshot.staleness.reasons,
        weakestDomain: readinessCtx.weakestDomain,
        weakestScenario: readinessCtx.weakestScenario,
      },
      recentSummaries: summaryRows.map((s) => ({
        scopeType: s.scopeType as TutorScopeType,
        lessonId: s.lessonId,
        summaryText: s.summaryText,
        recommendedNext: s.recommendedNext,
      })),
      relevantEpisodes: episodeRows.map((e) => ({
        kind: e.episodeKind,
        conceptId: e.conceptId,
        summary: e.summary,
      })),
    });
  });
}
