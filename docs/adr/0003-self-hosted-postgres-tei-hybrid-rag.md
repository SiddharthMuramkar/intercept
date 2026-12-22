# Self-Hosted PostgreSQL + Local TEI Hybrid RAG

Intercept runs its Hybrid RAG store 100% locally on the single VPS using PostgreSQL 18 + `pgvector 1.0.0` (`halfvec(1024)` HNSW + dual lexical `fts_en` stemmed prose and `fts_code` raw/split code identifiers + `pg_trgm`, fused via SQL RRF `k = 60`, no Day-1 CPU cross-encoder reranker) backed by local HuggingFace TEI `cpu-1.10` serving `Qwen/Qwen3-Embedding-0.6B` behind an `embedTexts()` seam. LithosAI does not expose an `/embeddings` endpoint (`404`), and this VPS provides 8 vCPU AMD EPYC 9354P (AVX-512F, AVX-512 VNNI, AVX-512 BF16) with ~27 GiB available RAM, allowing ACID joins between curriculum, **Learner Memory**, and vectors with zero external embedding egress.

## Considered Options

- **External embedding API (Voyage AI `voyage-4` / OpenAI `text-embedding-3-small`)**: Low direct cost, but adds an extra vendor key, network RTT, external failure mode, and data-retention opt-out steps. Retained only behind the swappable `embedTexts()` seam (with `voyageai/voyage-4-nano` A/B-testable locally on our CCAR-F golden eval).
- **Dedicated vector database (Qdrant / LanceDB) or ParadeDB `pg_search`**: Adds dual-write sync complexity and extra daemon RAM (Qdrant), lacks OLTP multi-user ACID semantics (LanceDB/`sqlite-vec`), or introduces AGPL-3.0 copyleft obligations (`pg_search`).
- **Day-1 CPU cross-encoder reranker or `timescale/pg_textsearch` BM25**: Deferred pending a 30–50 query CCAR-F golden eval because CPU cross-encoders add 0.6–30 s latency with zero/negative lift on exact code identifiers.

## Consequences

- `rag_chunks` stores four curated sources (CCAR-F Exam Guide v1.2, cached official Anthropic/Claude Code/Agent SDK/MCP docs, Intercept **Lesson** notes, and the **Misconception** catalogue) refreshed via a versioned CLI re-ingest pipeline rather than an autonomous VPS crawler; live doc freshness is handled on demand by Parallel Search.
- Ingestion records source URL, version, attribution, and licensing metadata; third-party documentation snapshots remain solely in the self-hosted VPS Postgres store and are never committed or redistributed in the public GitHub repository.
- Queries must explicitly set `SET LOCAL hnsw.iterative_scan` per transaction (`pgvector 1.0.0` default-on distance-filter caveat) and mount PostgreSQL 18 volumes at `/var/lib/postgresql` with `--shm-size=2g`.
