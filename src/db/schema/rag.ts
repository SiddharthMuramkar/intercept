import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  customType,
  halfvec,
  index,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

/**
 * Self-hosted Hybrid RAG corpus table (ADR-0003).
 * Stores curated non-assessment documentation chunks ONLY:
 *   - exam_guide (CCAR-F v1.2 Exam Guide)
 *   - cached_official_docs (VPS-only external docs cache; never committed to Git)
 *   - lesson_prose / runtime_note (public Lesson content & Runtime Notes)
 *   - misconception (public Misconception titles & remediation hints)
 *
 * Non-learner-owned shared reference table: `intercept_app` gets SELECT-only grant;
 * ingestion CLI writes using the privileged migrator/owner role.
 */
export const ragChunks = pgTable(
  "rag_chunks",
  {
    id: bigserial("id", { mode: "bigint" }).primaryKey(),
    sourceKind: text("source_kind").notNull(),
    sourceKey: text("source_key").notNull(),
    docVersion: text("doc_version").notNull(),
    isLatest: boolean("is_latest").notNull().default(true),
    title: text("title").notNull(),
    url: text("url"),
    license: text("license").notNull(),
    attribution: text("attribution").notNull(),
    examDomain: smallint("exam_domain"),
    taskStatement: text("task_statement"),
    headingPath: text("heading_path").notNull().default(""),
    contextPrefix: text("context_prefix").notNull().default(""),
    body: text("body").notNull(),
    codeIdentifiers: text("code_identifiers").array().notNull().default(sql`'{}'::text[]`),
    codeIdText: text("code_id_text").notNull().default(""),
    ftsEn: tsvector("fts_en").generatedAlwaysAs(
      sql`to_tsvector('english', coalesce("title", '') || ' ' || coalesce("heading_path", '') || ' ' || coalesce("context_prefix", '') || ' ' || "body")`,
    ),
    ftsCode: tsvector("fts_code").generatedAlwaysAs(
      sql`to_tsvector('simple', coalesce("code_id_text", ''))`,
    ),
    embedding: halfvec("embedding", { dimensions: 1024 }),
    embeddingModel: text("embedding_model"),
    contentHash: text("content_hash").notNull(),
    verifiedAt: text("verified_at").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("rag_chunks_source_version_hash_unique").on(
      table.sourceKey,
      table.docVersion,
      table.contentHash,
    ),
    index("rag_chunks_emb_hnsw")
      .using("hnsw", table.embedding.op("halfvec_cosine_ops"))
      .with({ m: 16, ef_construction: 64 })
      .where(sql`${table.isLatest} = true AND ${table.embedding} IS NOT NULL`),
    index("rag_chunks_fts_en_gin").using("gin", table.ftsEn).where(sql`${table.isLatest} = true`),
    index("rag_chunks_fts_code_gin")
      .using("gin", table.ftsCode)
      .where(sql`${table.isLatest} = true`),
    index("rag_chunks_code_trgm")
      .using("gin", table.codeIdText.op("gin_trgm_ops"))
      .where(sql`${table.isLatest} = true`),
    index("rag_chunks_source_latest_idx")
      .on(table.sourceKind, table.sourceKey, table.docVersion)
      .where(sql`${table.isLatest} = true`),
    index("rag_chunks_domain_idx")
      .on(table.examDomain, table.taskStatement)
      .where(sql`${table.isLatest} = true`),
    check(
      "rag_chunks_source_kind_check",
      sql`${table.sourceKind} IN ('exam_guide', 'cached_official_docs', 'lesson_prose', 'runtime_note', 'misconception')`,
    ),
    check(
      "rag_chunks_exam_domain_check",
      sql`${table.examDomain} IS NULL OR ${table.examDomain} BETWEEN 1 AND 5`,
    ),
  ],
);
