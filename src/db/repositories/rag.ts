import { eq, inArray, sql } from "drizzle-orm";
import { buildCitationsFromChunks } from "@/core/rag/citations";
import {
  RAG_CANDIDATE_LIMIT,
  RAG_DEFAULT_TOP_K,
  RAG_EMBEDDING_DIM,
  RAG_RRF_K,
} from "@/core/rag/constants";
import {
  assertNoAssessmentItemLeakage,
  type ForbiddenFingerprints,
} from "@/core/rag/exclusion-guard";
import { extractQueryCodeTerms } from "@/core/rag/identifiers";
import type {
  RagChunkInput,
  RagChunkRecord,
  RagHit,
  RagRetrievalLeg,
  RagRetrieveResult,
  RagSourceKind,
} from "@/core/rag/types";
import type { AppDb } from "@/db/client";
import { ragChunks } from "@/db/schema";

export interface SearchRagChunksInput {
  readonly query: string;
  readonly queryVector?: readonly number[] | null;
  readonly examDomain?: number | null;
  readonly limit?: number;
  readonly candidateLimit?: number;
}

interface RawRrfRow extends Record<string, unknown> {
  id: string;
  source_kind: RagSourceKind;
  source_key: string;
  doc_version: string;
  title: string;
  url: string | null;
  license: string;
  attribution: string;
  exam_domain: number | null;
  task_statement: string | null;
  heading_path: string;
  context_prefix: string;
  body: string;
  code_identifiers: string[];
  content_hash: string;
  verified_at: string;
  rrf_score: string | number;
  matched_legs: RagRetrievalLeg[];
}

function serializeHalfvec(vec: readonly number[]): string {
  if (vec.length !== RAG_EMBEDDING_DIM) {
    throw new Error(`Expected ${RAG_EMBEDDING_DIM}-dim embedding vector, got ${vec.length}`);
  }
  for (let i = 0; i < vec.length; i += 1) {
    const val = vec[i];
    if (typeof val !== "number" || !Number.isFinite(val)) {
      throw new Error(`Embedding vector contains non-finite value at index ${i}`);
    }
  }
  return `[${vec.join(",")}]`;
}

/**
 * Single-roundtrip PostgreSQL 18 + pgvector 1.0.0 Hybrid RRF (`k = 60`) retriever.
 * Sets transaction-scoped `SET LOCAL hnsw.iterative_scan = 'relaxed_order'` per ADR-0003.
 * When `queryVector` is null/omitted, seamlessly falls back to lexical-only RRF
 * (`fts_en` + `fts_code` + `pg_trgm`).
 */
export async function searchRagChunksHybrid(
  db: AppDb,
  input: SearchRagChunksInput,
): Promise<RagRetrieveResult> {
  const trimmedQuery = input.query.trim();
  const limit = Math.max(1, Math.min(20, input.limit ?? RAG_DEFAULT_TOP_K));
  const candidateLimit = Math.max(limit, input.candidateLimit ?? RAG_CANDIDATE_LIMIT);
  const examDomain =
    typeof input.examDomain === "number" && input.examDomain >= 1 && input.examDomain <= 5
      ? Math.trunc(input.examDomain)
      : null;

  if (!trimmedQuery) {
    return {
      hits: [],
      citations: [],
      mode: input.queryVector ? "hybrid" : "lexical_fallback",
      fallbackNotice: null,
    };
  }

  const { rawIdentifiers, normalizedTerms } = extractQueryCodeTerms(trimmedQuery);
  const rawIdentifiersJson = JSON.stringify(rawIdentifiers);
  const hasVector =
    Array.isArray(input.queryVector) && input.queryVector.length === RAG_EMBEDDING_DIM;
  const vectorLiteral = hasVector ? serializeHalfvec(input.queryVector as readonly number[]) : null;
  const trgmQuery = rawIdentifiers[0] ?? trimmedQuery;

  const rows = await db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL hnsw.iterative_scan = 'relaxed_order'`);
    await tx.execute(sql`SET LOCAL hnsw.ef_search = 100`);

    const semanticCte = vectorLiteral
      ? sql`
        semantic AS (
          SELECT
            id,
            ROW_NUMBER() OVER (ORDER BY embedding <=> ${vectorLiteral}::halfvec(1024), id ASC) AS rnk
          FROM rag_chunks
          WHERE is_latest = true
            AND embedding IS NOT NULL
            AND (${examDomain}::smallint IS NULL OR exam_domain = ${examDomain}::smallint)
          ORDER BY embedding <=> ${vectorLiteral}::halfvec(1024), id ASC
          LIMIT ${candidateLimit}
        ),`
      : sql`
        semantic AS (
          SELECT NULL::bigint AS id, NULL::bigint AS rnk WHERE false
        ),`;

    const result = await tx.execute<RawRrfRow>(sql`
      WITH
        ${semanticCte}
        lexical_en AS (
          SELECT
            id,
            ROW_NUMBER() OVER (
              ORDER BY ts_rank_cd(fts_en, websearch_to_tsquery('english', ${trimmedQuery})) DESC, id ASC
            ) AS rnk
          FROM rag_chunks
          WHERE is_latest = true
            AND (${examDomain}::smallint IS NULL OR exam_domain = ${examDomain}::smallint)
            AND fts_en @@ websearch_to_tsquery('english', ${trimmedQuery})
          ORDER BY ts_rank_cd(fts_en, websearch_to_tsquery('english', ${trimmedQuery})) DESC, id ASC
          LIMIT ${candidateLimit}
        ),
        query_ids AS (
          SELECT ARRAY(SELECT jsonb_array_elements_text(${rawIdentifiersJson}::jsonb)) AS ids
        ),
        lexical_code AS (
          SELECT
            rc.id,
            ROW_NUMBER() OVER (
              ORDER BY
                CASE WHEN (cardinality(qi.ids) > 0 AND rc.code_identifiers && qi.ids) THEN 1 ELSE 0 END DESC,
                ts_rank_cd(rc.fts_code, plainto_tsquery('simple', ${normalizedTerms})) DESC,
                rc.id ASC
            ) AS rnk
          FROM rag_chunks rc
          CROSS JOIN query_ids qi
          WHERE rc.is_latest = true
            AND (${examDomain}::smallint IS NULL OR rc.exam_domain = ${examDomain}::smallint)
            AND (
              (cardinality(qi.ids) > 0 AND rc.code_identifiers && qi.ids)
              OR rc.fts_code @@ plainto_tsquery('simple', ${normalizedTerms})
            )
          ORDER BY
            CASE WHEN (cardinality(qi.ids) > 0 AND rc.code_identifiers && qi.ids) THEN 1 ELSE 0 END DESC,
            ts_rank_cd(rc.fts_code, plainto_tsquery('simple', ${normalizedTerms})) DESC,
            rc.id ASC
          LIMIT ${candidateLimit}
        ),
        trigram_code AS (
          SELECT
            id,
            ROW_NUMBER() OVER (
              ORDER BY GREATEST(word_similarity(${trgmQuery}, code_id_text), similarity(code_id_text, ${trgmQuery})) DESC, id ASC
            ) AS rnk
          FROM rag_chunks
          WHERE is_latest = true
            AND code_id_text <> ''
            AND (${examDomain}::smallint IS NULL OR exam_domain = ${examDomain}::smallint)
            AND (
              word_similarity(${trgmQuery}, code_id_text) >= 0.35
              OR similarity(code_id_text, ${trgmQuery}) >= 0.15
            )
          ORDER BY GREATEST(word_similarity(${trgmQuery}, code_id_text), similarity(code_id_text, ${trgmQuery})) DESC, id ASC
          LIMIT ${candidateLimit}
        ),
        all_legs AS (
          SELECT id, 'semantic'::text AS leg, (1.0 / (${RAG_RRF_K}::float8 + rnk)) AS score FROM semantic
          UNION ALL
          SELECT id, 'fts_en'::text AS leg, (1.0 / (${RAG_RRF_K}::float8 + rnk)) AS score FROM lexical_en
          UNION ALL
          SELECT id, 'fts_code'::text AS leg, (1.0 / (${RAG_RRF_K}::float8 + rnk)) AS score FROM lexical_code
          UNION ALL
          SELECT id, 'pg_trgm'::text AS leg, (1.0 / (${RAG_RRF_K}::float8 + rnk)) AS score FROM trigram_code
        ),
        fused AS (
          SELECT
            id,
            SUM(score) AS rrf_score,
            ARRAY_AGG(leg ORDER BY leg) AS matched_legs
          FROM all_legs
          GROUP BY id
        )
      SELECT
        rc.id::text AS id,
        rc.source_kind,
        rc.source_key,
        rc.doc_version,
        rc.title,
        rc.url,
        rc.license,
        rc.attribution,
        rc.exam_domain,
        rc.task_statement,
        rc.heading_path,
        rc.context_prefix,
        rc.body,
        rc.code_identifiers,
        rc.content_hash,
        rc.verified_at,
        f.rrf_score,
        f.matched_legs
      FROM fused f
      INNER JOIN rag_chunks rc ON rc.id = f.id
      ORDER BY f.rrf_score DESC, rc.id ASC
      LIMIT ${limit}
    `);

    return result.rows;
  });

  const hits: RagHit[] = rows.map((row) => ({
    chunk: {
      id: row.id,
      sourceKind: row.source_kind,
      sourceKey: row.source_key,
      docVersion: row.doc_version,
      title: row.title,
      url: row.url,
      license: row.license,
      attribution: row.attribution,
      examDomain: row.exam_domain,
      taskStatement: row.task_statement,
      headingPath: row.heading_path,
      contextPrefix: row.context_prefix,
      body: row.body,
      codeIdentifiers: Array.isArray(row.code_identifiers) ? row.code_identifiers : [],
      contentHash: row.content_hash,
      verifiedAt: row.verified_at,
    } satisfies RagChunkRecord,
    rrfScore: Number(row.rrf_score),
    matchedLegs: Array.isArray(row.matched_legs) ? row.matched_legs : [],
  }));

  return {
    hits,
    citations: buildCitationsFromChunks(hits.map((h) => h.chunk)),
    mode: hasVector ? "hybrid" : "lexical_fallback",
    fallbackNotice: null,
  };
}

export interface IngestRagSourceInput {
  readonly sourceKind: RagSourceKind;
  readonly chunks: readonly RagChunkInput[];
  readonly embedder?: (texts: string[]) => Promise<number[][]>;
  readonly embeddingModel?: string;
  readonly batchSize?: number;
  readonly forbiddenFingerprints?: ForbiddenFingerprints;
}

export interface IngestRagSourceResult {
  readonly sourceKind: RagSourceKind;
  readonly inserted: number;
  readonly updated: number;
  readonly skipped: number;
  readonly pruned: number;
  readonly embedded: number;
}

function chunkDedupKey(chunk: {
  sourceKey: string;
  docVersion: string;
  contentHash: string;
}): string {
  return `${chunk.sourceKey}::${chunk.docVersion}::${chunk.contentHash}`;
}

function chunkTextForEmbedding(chunk: RagChunkInput): string {
  return `${chunk.contextPrefix}\n${chunk.title}\n${chunk.body}`.trim();
}

/**
 * Versioned idempotent ingestion for one `source_kind` (migrator/owner role only).
 * - Enforces hard Assessment Item exclusion guard BEFORE touching Postgres.
 * - Skips unchanged `(source_key, doc_version, content_hash)` rows without re-embedding.
 * - Embeds only new or re-indexed chunks in batches.
 * - Prunes obsolete rows / superseded versions cleanly inside one transaction.
 */
export async function ingestRagChunksForSource(
  db: AppDb,
  input: IngestRagSourceInput,
): Promise<IngestRagSourceResult> {
  // Always validate exclusion invariants before writing anything.
  for (const chunk of input.chunks) {
    if (chunk.sourceKind !== input.sourceKind) {
      throw new Error(
        `Chunk ${chunk.sourceKey} has sourceKind "${chunk.sourceKind}" expected "${input.sourceKind}"`,
      );
    }
  }
  assertNoAssessmentItemLeakage(
    input.chunks,
    input.forbiddenFingerprints ?? { shingles: new Set(), fullTexts: [] },
  );

  const batchSize = Math.max(1, Math.min(64, input.batchSize ?? 32));
  const embeddingModel = input.embedder
    ? (input.embeddingModel ?? "Qwen/Qwen3-Embedding-0.6B")
    : null;

  // Deduplicate incoming chunks by `(sourceKey, docVersion, contentHash)`.
  const uniqueChunks: RagChunkInput[] = [];
  const incomingKeys = new Set<string>();
  for (const chunk of input.chunks) {
    const key = chunkDedupKey(chunk);
    if (incomingKeys.has(key)) continue;
    incomingKeys.add(key);
    uniqueChunks.push(chunk);
  }

  const existingRows = await db
    .select({
      id: ragChunks.id,
      sourceKey: ragChunks.sourceKey,
      docVersion: ragChunks.docVersion,
      contentHash: ragChunks.contentHash,
      embeddingModel: ragChunks.embeddingModel,
      hasEmbedding: sql<boolean>`${ragChunks.embedding} IS NOT NULL`,
      title: ragChunks.title,
      url: ragChunks.url,
      verifiedAt: ragChunks.verifiedAt,
      isLatest: ragChunks.isLatest,
    })
    .from(ragChunks)
    .where(eq(ragChunks.sourceKind, input.sourceKind));

  const existingByKey = new Map(existingRows.map((row) => [chunkDedupKey(row), row]));

  const toInsert: RagChunkInput[] = [];
  const toReembedExisting: { id: bigint; chunk: RagChunkInput }[] = [];
  const toMetadataUpdate: { id: bigint; chunk: RagChunkInput }[] = [];
  let skipped = 0;

  for (const chunk of uniqueChunks) {
    const key = chunkDedupKey(chunk);
    const existing = existingByKey.get(key);
    if (!existing) {
      toInsert.push(chunk);
      continue;
    }

    const needsEmbedding =
      Boolean(input.embedder) &&
      (!existing.hasEmbedding || existing.embeddingModel !== embeddingModel);
    const metadataChanged =
      existing.title !== chunk.title ||
      existing.url !== chunk.url ||
      existing.verifiedAt !== chunk.verifiedAt ||
      !existing.isLatest;

    if (needsEmbedding) {
      toReembedExisting.push({ id: existing.id, chunk });
    } else if (metadataChanged) {
      toMetadataUpdate.push({ id: existing.id, chunk });
    } else {
      skipped += 1;
    }
  }

  // Embed only new chunks + existing chunks missing an embedding for the target model.
  const chunksNeedingEmbed = [...toInsert, ...toReembedExisting.map((r) => r.chunk)];
  const embeddings = new Map<string, number[]>();
  let embedded = 0;

  if (input.embedder && chunksNeedingEmbed.length > 0) {
    for (let i = 0; i < chunksNeedingEmbed.length; i += batchSize) {
      const slice = chunksNeedingEmbed.slice(i, i + batchSize);
      const vectors = await input.embedder(slice.map(chunkTextForEmbedding));
      if (vectors.length !== slice.length) {
        throw new Error(
          `Embedder returned ${vectors.length} vectors for batch of ${slice.length} chunks`,
        );
      }
      for (let j = 0; j < slice.length; j += 1) {
        const chunk = slice[j];
        const vec = vectors[j];
        if (!chunk || !vec) continue;
        serializeHalfvec(vec); // validate dimension & finiteness early
        embeddings.set(chunkDedupKey(chunk), vec);
        embedded += 1;
      }
    }
  }

  const obsoleteIds = existingRows
    .filter((row) => !incomingKeys.has(chunkDedupKey(row)))
    .map((row) => row.id);

  await db.transaction(async (tx) => {
    for (const chunk of toInsert) {
      const vec = embeddings.get(chunkDedupKey(chunk));
      await tx.insert(ragChunks).values({
        sourceKind: chunk.sourceKind,
        sourceKey: chunk.sourceKey,
        docVersion: chunk.docVersion,
        isLatest: true,
        title: chunk.title,
        url: chunk.url,
        license: chunk.license,
        attribution: chunk.attribution,
        examDomain: chunk.examDomain,
        taskStatement: chunk.taskStatement,
        headingPath: chunk.headingPath,
        contextPrefix: chunk.contextPrefix,
        body: chunk.body,
        codeIdentifiers: [...chunk.codeIdentifiers],
        codeIdText: chunk.codeIdText,
        embedding: vec ?? null,
        embeddingModel: vec ? embeddingModel : null,
        contentHash: chunk.contentHash,
        verifiedAt: chunk.verifiedAt,
        updatedAt: new Date(),
      });
    }

    for (const { id, chunk } of toReembedExisting) {
      const vec = embeddings.get(chunkDedupKey(chunk));
      await tx
        .update(ragChunks)
        .set({
          title: chunk.title,
          url: chunk.url,
          verifiedAt: chunk.verifiedAt,
          isLatest: true,
          embedding: vec ?? null,
          embeddingModel: vec ? embeddingModel : null,
          updatedAt: new Date(),
        })
        .where(eq(ragChunks.id, id));
    }

    for (const { id, chunk } of toMetadataUpdate) {
      await tx
        .update(ragChunks)
        .set({
          title: chunk.title,
          url: chunk.url,
          verifiedAt: chunk.verifiedAt,
          isLatest: true,
          updatedAt: new Date(),
        })
        .where(eq(ragChunks.id, id));
    }

    if (obsoleteIds.length > 0) {
      await tx.delete(ragChunks).where(inArray(ragChunks.id, obsoleteIds));
    }
  });

  return {
    sourceKind: input.sourceKind,
    inserted: toInsert.length,
    updated: toReembedExisting.length + toMetadataUpdate.length,
    skipped,
    pruned: obsoleteIds.length,
    embedded,
  };
}
