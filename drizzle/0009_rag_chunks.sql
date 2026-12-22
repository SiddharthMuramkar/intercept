CREATE TABLE "rag_chunks" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"source_kind" text NOT NULL,
	"source_key" text NOT NULL,
	"doc_version" text NOT NULL,
	"is_latest" boolean DEFAULT true NOT NULL,
	"title" text NOT NULL,
	"url" text,
	"license" text NOT NULL,
	"attribution" text NOT NULL,
	"exam_domain" smallint,
	"task_statement" text,
	"heading_path" text DEFAULT '' NOT NULL,
	"context_prefix" text DEFAULT '' NOT NULL,
	"body" text NOT NULL,
	"code_identifiers" text[] DEFAULT '{}'::text[] NOT NULL,
	"code_id_text" text DEFAULT '' NOT NULL,
	"fts_en" "tsvector" GENERATED ALWAYS AS (to_tsvector('english', coalesce("title", '') || ' ' || coalesce("heading_path", '') || ' ' || coalesce("context_prefix", '') || ' ' || "body")) STORED,
	"fts_code" "tsvector" GENERATED ALWAYS AS (to_tsvector('simple', coalesce("code_id_text", ''))) STORED,
	"embedding" halfvec(1024),
	"embedding_model" text,
	"content_hash" text NOT NULL,
	"verified_at" text NOT NULL,
	"fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rag_chunks_source_version_hash_unique" UNIQUE("source_key","doc_version","content_hash"),
	CONSTRAINT "rag_chunks_source_kind_check" CHECK ("rag_chunks"."source_kind" IN ('exam_guide', 'cached_official_docs', 'lesson_prose', 'runtime_note', 'misconception')),
	CONSTRAINT "rag_chunks_exam_domain_check" CHECK ("rag_chunks"."exam_domain" IS NULL OR "rag_chunks"."exam_domain" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE INDEX "rag_chunks_emb_hnsw" ON "rag_chunks" USING hnsw ("embedding" halfvec_cosine_ops) WITH (m=16,ef_construction=64) WHERE "rag_chunks"."is_latest" = true AND "rag_chunks"."embedding" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "rag_chunks_fts_en_gin" ON "rag_chunks" USING gin ("fts_en") WHERE "rag_chunks"."is_latest" = true;--> statement-breakpoint
CREATE INDEX "rag_chunks_fts_code_gin" ON "rag_chunks" USING gin ("fts_code") WHERE "rag_chunks"."is_latest" = true;--> statement-breakpoint
CREATE INDEX "rag_chunks_code_trgm" ON "rag_chunks" USING gin ("code_id_text" gin_trgm_ops) WHERE "rag_chunks"."is_latest" = true;--> statement-breakpoint
CREATE INDEX "rag_chunks_source_latest_idx" ON "rag_chunks" USING btree ("source_kind","source_key","doc_version") WHERE "rag_chunks"."is_latest" = true;--> statement-breakpoint
CREATE INDEX "rag_chunks_domain_idx" ON "rag_chunks" USING btree ("exam_domain","task_statement") WHERE "rag_chunks"."is_latest" = true;