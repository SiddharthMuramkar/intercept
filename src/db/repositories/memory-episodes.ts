import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { domainIdToNumber } from "@/core/drills/selection";
import {
  computeEpisodeContentHash,
  type EpisodeKind,
  mergeInferredMisconception,
  type SessionExtractionOutput,
} from "@/core/memory/extraction";
import type {
  MisconceptionEvidenceSource,
  MisconceptionRecord,
  MisconceptionStatus,
  StreakEntry,
} from "@/core/memory/misconception-machine";
import type { TutorScopeType } from "@/core/tutor/types";
import { MISCONCEPTION_IDS, MISCONCEPTIONS } from "@/curriculum/registries";
import type { AppDb } from "@/db/client";
import { withLearnerTx } from "@/db/rls";
import {
  learnerEpisodes,
  learnerMisconceptionEvents,
  learnerMisconceptions,
  tutorSessionSummaries,
  tutorSessions,
} from "@/db/schema";

const ALLOWED_MISCONCEPTION_SET = new Set<string>(MISCONCEPTION_IDS);

export interface StoredLearnerEpisode {
  readonly episodeId: string;
  readonly tutorSessionId: string;
  readonly conceptId: string | null;
  readonly examDomain: number | null;
  readonly misconceptionCode: string | null;
  readonly episodeKind: EpisodeKind;
  readonly summary: string;
  readonly evidenceExcerpt: string | null;
  readonly createdAt: Date;
  readonly similarity: number | null;
}

export interface StoredSessionSummary {
  readonly tutorSessionId: string;
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly examDomain: number | null;
  readonly summaryText: string;
  readonly strengths: readonly string[];
  readonly weakSpots: readonly string[];
  readonly inferredMisconceptions: readonly string[];
  readonly recommendedNext: string | null;
  readonly extractionModel: string;
  readonly compactedRetry: boolean;
  readonly endedAt: Date;
}

export interface PersistSessionExtractionInput {
  readonly learnerId: string;
  readonly tutorSessionId: string;
  readonly scopeType: TutorScopeType;
  readonly lessonId: string | null;
  readonly examDomain: number | null;
  readonly extractionModel: string;
  readonly compactedRetry: boolean;
  readonly endedAt: Date;
  readonly now: Date;
  readonly output: SessionExtractionOutput;
  /** Parallel array matching `output.episodes`; `null` when TEI was unavailable. */
  readonly episodeEmbeddings: readonly (readonly number[] | null)[];
  readonly embeddingModel: string | null;
}

function toVectorLiteral(vec: readonly number[]): string {
  return `[${vec.map((n) => (Number.isFinite(n) ? n : 0)).join(",")}]`;
}

function mapMisconceptionRow(row: typeof learnerMisconceptions.$inferSelect): MisconceptionRecord {
  return {
    status: row.status as MisconceptionStatus,
    evidenceSource: row.evidenceSource as MisconceptionEvidenceSource,
    observationCount: row.observationCount,
    streak: Array.isArray(row.streak) ? (row.streak as StreakEntry[]) : [],
    remediatedAt: row.remediatedAt?.toISOString() ?? null,
  };
}

/**
 * Atomically persists extracted Layer 3 episodes, Layer 4 session summary, and
 * inferred `tutor_chat` Misconceptions under FORCE RLS.
 *
 * Hard safety invariants (enforced both via domain logic and SQL WHERE guards):
 * - Rejects any Misconception code outside the closed CCAR-F v1.2 `MIS-*` registry.
 * - NEVER clears, downgrades, or mutates `evidence_source = 'assessment'` rows.
 * - NEVER overwrites `status = 'dismissed_by_learner'` audit states.
 */
export async function persistSessionExtraction(
  db: AppDb,
  input: PersistSessionExtractionInput,
): Promise<{
  readonly persistedEpisodes: number;
  readonly inferredApplied: number;
  readonly inferredPreserved: number;
}> {
  const { learnerId, tutorSessionId, output, now } = input;

  return withLearnerTx(db, learnerId, async (tx) => {
    const inferredCodes = output.inferredMisconceptions
      .map((m) => m.code)
      .filter((code) => ALLOWED_MISCONCEPTION_SET.has(code));

    await tx
      .insert(tutorSessionSummaries)
      .values({
        tutorSessionId,
        learnerId,
        scopeType: input.scopeType,
        lessonId: input.lessonId,
        examDomain: input.examDomain,
        summaryText: output.summaryText,
        strengths: [...output.strengths],
        weakSpots: [...output.weakSpots],
        inferredMisconceptions: inferredCodes,
        recommendedNext: output.recommendedNext,
        extractionModel: input.extractionModel,
        compactedRetry: input.compactedRetry,
        endedAt: input.endedAt,
        createdAt: now,
      })
      .onConflictDoUpdate({
        target: tutorSessionSummaries.tutorSessionId,
        set: {
          summaryText: output.summaryText,
          strengths: [...output.strengths],
          weakSpots: [...output.weakSpots],
          inferredMisconceptions: inferredCodes,
          recommendedNext: output.recommendedNext,
          extractionModel: input.extractionModel,
          compactedRetry: input.compactedRetry,
          endedAt: input.endedAt,
        },
      });

    let persistedEpisodes = 0;
    for (let i = 0; i < output.episodes.length; i += 1) {
      const ep = output.episodes[i];
      if (!ep) continue;
      if (ep.misconceptionCode !== null && !ALLOWED_MISCONCEPTION_SET.has(ep.misconceptionCode)) {
        continue;
      }
      const embedding = input.episodeEmbeddings[i] ?? null;
      const contentHash = computeEpisodeContentHash(ep.kind, ep.summary, ep.misconceptionCode);
      const misDef = ep.misconceptionCode
        ? MISCONCEPTIONS[ep.misconceptionCode as keyof typeof MISCONCEPTIONS]
        : undefined;
      const examDomain = input.examDomain ?? (misDef ? domainIdToNumber(misDef.examDomain) : null);

      const inserted = await tx
        .insert(learnerEpisodes)
        .values({
          learnerId,
          tutorSessionId,
          conceptId: ep.conceptId,
          examDomain,
          misconceptionCode: ep.misconceptionCode,
          episodeKind: ep.kind,
          summary: ep.summary,
          evidenceExcerpt: ep.evidenceExcerpt,
          contentHash,
          embedding: embedding ? [...embedding] : null,
          embeddingModel: embedding ? input.embeddingModel : null,
          createdAt: now,
        })
        .onConflictDoNothing({
          target: [learnerEpisodes.tutorSessionId, learnerEpisodes.contentHash],
        })
        .returning({ episodeId: learnerEpisodes.episodeId });

      if (inserted.length > 0) {
        persistedEpisodes += 1;
      }
    }

    let inferredApplied = 0;
    let inferredPreserved = 0;

    for (const item of output.inferredMisconceptions) {
      const [existingRow] = await tx
        .select()
        .from(learnerMisconceptions)
        .where(
          and(
            eq(learnerMisconceptions.learnerId, learnerId),
            eq(learnerMisconceptions.code, item.code),
          ),
        )
        .for("update")
        .limit(1);

      const decision = mergeInferredMisconception(
        existingRow ? mapMisconceptionRow(existingRow) : null,
        { code: item.code, now },
        ALLOWED_MISCONCEPTION_SET,
      );

      if (decision.action === "insert_inferred") {
        await tx
          .insert(learnerMisconceptions)
          .values({
            learnerId,
            code: item.code,
            status: "active",
            evidenceSource: "tutor_chat",
            observationCount: 1,
            streak: [],
            firstObservedAt: now,
            lastObservedAt: now,
            remediatedAt: null,
            updatedAt: now,
          })
          .onConflictDoNothing();

        await tx.insert(learnerMisconceptionEvents).values({
          learnerId,
          code: item.code,
          eventType: "inferred_observed",
          fromStatus: null,
          toStatus: "active",
          evidenceSource: "tutor_chat",
          occurredAt: now,
        });
        inferredApplied += 1;
      } else if (decision.action === "increment_inferred") {
        // Belt-and-suspenders SQL guard: never touch assessment-verified or dismissed rows.
        const updated = await tx
          .update(learnerMisconceptions)
          .set({
            status: decision.record.status,
            evidenceSource: "tutor_chat",
            observationCount: decision.record.observationCount,
            lastObservedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(learnerMisconceptions.learnerId, learnerId),
              eq(learnerMisconceptions.code, item.code),
              eq(learnerMisconceptions.evidenceSource, "tutor_chat"),
              sql`${learnerMisconceptions.status} <> 'dismissed_by_learner'`,
            ),
          )
          .returning({ code: learnerMisconceptions.code });

        if (updated.length > 0) {
          await tx.insert(learnerMisconceptionEvents).values({
            learnerId,
            code: item.code,
            eventType: "inferred_observed",
            fromStatus: existingRow?.status ?? null,
            toStatus: decision.record.status,
            evidenceSource: "tutor_chat",
            occurredAt: now,
          });
          inferredApplied += 1;
        } else {
          inferredPreserved += 1;
        }
      } else {
        inferredPreserved += 1;
      }
    }

    await tx
      .update(tutorSessions)
      .set({
        extractionStatus: "completed",
        extractionSkipReason: null,
      })
      .where(
        and(
          eq(tutorSessions.learnerId, learnerId),
          eq(tutorSessions.tutorSessionId, tutorSessionId),
        ),
      );

    return { persistedEpisodes, inferredApplied, inferredPreserved };
  });
}

export async function markSessionExtractionSkipped(
  db: AppDb,
  learnerId: string,
  tutorSessionId: string,
  reason: string,
): Promise<void> {
  await withLearnerTx(db, learnerId, async (tx) => {
    await tx
      .update(tutorSessions)
      .set({
        extractionStatus: "skipped",
        extractionSkipReason: reason.slice(0, 120),
      })
      .where(
        and(
          eq(tutorSessions.learnerId, learnerId),
          eq(tutorSessions.tutorSessionId, tutorSessionId),
        ),
      );
  });
}

export async function markSessionExtractionFailed(
  db: AppDb,
  learnerId: string,
  tutorSessionId: string,
  reason: string,
): Promise<void> {
  await withLearnerTx(db, learnerId, async (tx) => {
    await tx
      .update(tutorSessions)
      .set({
        extractionStatus: "failed",
        extractionSkipReason: reason.slice(0, 120),
      })
      .where(
        and(
          eq(tutorSessions.learnerId, learnerId),
          eq(tutorSessions.tutorSessionId, tutorSessionId),
        ),
      );
  });
}

export interface RetrieveEpisodesResult {
  readonly mode: "vector_plus_recency" | "fallback_concept_recency";
  readonly episodes: readonly StoredLearnerEpisode[];
}

/**
 * Retrieves relevant tutoring episodes scoped strictly to one Learner.
 * - When `queryVector` is available: executes per-Learner B-tree pre-filter + cosine distance
 *   ordering (avoiding global HNSW multi-tenant recall drops).
 * - When TEI is unavailable (`queryVector === null`) or embeddings are null: gracefully degrades
 *   to `concept_id` + recency B-tree lookup.
 */
export async function retrieveRelevantEpisodes(
  db: AppDb,
  learnerId: string,
  options: {
    readonly queryVector?: readonly number[] | null;
    readonly conceptIds?: readonly string[];
    readonly limit?: number;
  } = {},
): Promise<RetrieveEpisodesResult> {
  const limit = Math.max(1, Math.min(options.limit ?? 4, 20));
  const conceptFilter = options.conceptIds?.filter(Boolean) ?? [];

  return withLearnerTx(db, learnerId, async (tx) => {
    if (options.queryVector && options.queryVector.length > 0) {
      const vecLiteral = toVectorLiteral(options.queryVector);
      const vectorRows = await tx.execute<{
        episode_id: string;
        tutor_session_id: string;
        concept_id: string | null;
        exam_domain: number | null;
        misconception_code: string | null;
        episode_kind: EpisodeKind;
        summary: string;
        evidence_excerpt: string | null;
        created_at: Date | string;
        similarity: number;
      }>(sql`
        WITH learner_pool AS (
          SELECT
            episode_id,
            tutor_session_id,
            concept_id,
            exam_domain,
            misconception_code,
            episode_kind,
            summary,
            evidence_excerpt,
            created_at,
            embedding
          FROM learner_episodes
          WHERE learner_id = ${learnerId}::uuid
            AND embedding IS NOT NULL
          ORDER BY created_at DESC
          LIMIT 200
        )
        SELECT
          episode_id,
          tutor_session_id,
          concept_id,
          exam_domain,
          misconception_code,
          episode_kind,
          summary,
          evidence_excerpt,
          created_at,
          (1 - (embedding <=> ${vecLiteral}::halfvec(1024)))::float8 AS similarity
        FROM learner_pool
        ORDER BY embedding <=> ${vecLiteral}::halfvec(1024) ASC, created_at DESC
        LIMIT ${limit}
      `);

      if (vectorRows.rows.length > 0) {
        return {
          mode: "vector_plus_recency",
          episodes: vectorRows.rows.map((r) => ({
            episodeId: r.episode_id,
            tutorSessionId: r.tutor_session_id,
            conceptId: r.concept_id,
            examDomain: r.exam_domain,
            misconceptionCode: r.misconception_code,
            episodeKind: r.episode_kind,
            summary: r.summary,
            evidenceExcerpt: r.evidence_excerpt,
            createdAt: new Date(r.created_at),
            similarity: Number.isFinite(r.similarity) ? r.similarity : null,
          })),
        };
      }
    }

    // Fallback: concept_id B-tree lookup supplemented by most-recent episodes (covers null embeddings too).
    const rows: Array<typeof learnerEpisodes.$inferSelect> = [];
    const seen = new Set<string>();

    if (conceptFilter.length > 0) {
      const conceptRows = await tx
        .select()
        .from(learnerEpisodes)
        .where(
          and(
            eq(learnerEpisodes.learnerId, learnerId),
            isNotNull(learnerEpisodes.conceptId),
            inArray(learnerEpisodes.conceptId, conceptFilter),
          ),
        )
        .orderBy(desc(learnerEpisodes.createdAt))
        .limit(limit);
      for (const row of conceptRows) {
        seen.add(row.episodeId);
        rows.push(row);
      }
    }

    if (rows.length < limit) {
      const recentRows = await tx
        .select()
        .from(learnerEpisodes)
        .where(eq(learnerEpisodes.learnerId, learnerId))
        .orderBy(desc(learnerEpisodes.createdAt))
        .limit(limit);
      for (const row of recentRows) {
        if (!seen.has(row.episodeId)) {
          seen.add(row.episodeId);
          rows.push(row);
          if (rows.length >= limit) break;
        }
      }
    }

    return {
      mode: "fallback_concept_recency",
      episodes: rows.map((r) => ({
        episodeId: r.episodeId,
        tutorSessionId: r.tutorSessionId,
        conceptId: r.conceptId,
        examDomain: r.examDomain,
        misconceptionCode: r.misconceptionCode,
        episodeKind: r.episodeKind as EpisodeKind,
        summary: r.summary,
        evidenceExcerpt: r.evidenceExcerpt,
        createdAt: r.createdAt,
        similarity: null,
      })),
    };
  });
}

export async function listRecentSessionSummaries(
  db: AppDb,
  learnerId: string,
  limit = 5,
): Promise<StoredSessionSummary[]> {
  const safeLimit = Math.max(1, Math.min(limit, 20));
  return withLearnerTx(db, learnerId, async (tx) => {
    const rows = await tx
      .select()
      .from(tutorSessionSummaries)
      .where(eq(tutorSessionSummaries.learnerId, learnerId))
      .orderBy(desc(tutorSessionSummaries.endedAt))
      .limit(safeLimit);

    return rows.map((r) => ({
      tutorSessionId: r.tutorSessionId,
      scopeType: r.scopeType as TutorScopeType,
      lessonId: r.lessonId,
      examDomain: r.examDomain,
      summaryText: r.summaryText,
      strengths: r.strengths,
      weakSpots: r.weakSpots,
      inferredMisconceptions: r.inferredMisconceptions,
      recommendedNext: r.recommendedNext,
      extractionModel: r.extractionModel,
      compactedRetry: r.compactedRetry,
      endedAt: r.endedAt,
    }));
  });
}
