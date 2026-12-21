# Self-Hosted Hybrid RAG & Longitudinal Learner Memory on Single VPS

**Ticket:** [#7 — Research: Self-Hosted Hybrid RAG & Longitudinal Learner Memory on Single VPS](https://github.com/SiddharthMuramkar/intercept/issues/7)
**Researched:** December 2026
**Target Host:** Ubuntu 24.04 Linux · 8 vCPU · 31 GiB RAM (~28 GiB available) · 350 GB free SSD · Docker 29.1.3 · Node v26.15 · pnpm · Python 3 / `uv` · **no GPU**
**Corpus Scale:** ~500–10,000 official Anthropic / CCAR-F curriculum chunks + per-**Learner** episodic memory entries and relational mastery state
**Inference Constraint:** LithosAI does not expose `/embeddings` (HTTP 404); embeddings must run locally on CPU or via a minimal external embedding API.

---

## Executive Summary & Recommended Stack

| Layer | Recommended Choice | Key Rationale | Phase 2 / Optional Upgrade |
| :--- | :--- | :--- | :--- |
| **Database & Vector Store** | Single **PostgreSQL 18.7 + `pgvector 1.0.0`** (`pgvector/pgvector:1.0.0-pg18-trixie`) | ACID joins across curriculum, **Learner Memory**, and vectors; zero dual-write drift; permissive PostgreSQL License; ~25–40 MB raw vector data at 10K × 1024-dim `halfvec`. | Add **`timescale/pg_textsearch` v1.6.1** (PostgreSQL License, BM25 + Block-Max WAND) in a thin Dockerfile layer once prose corpus eval shows IDF lift. |
| **Lexical + Hybrid Retrieval** | Dual `tsvector` (`english` prose + `simple` split/raw code identifiers) + `pg_trgm` GIN + `halfvec(1024)` HNSW + SQL **RRF (`k = 60`)** | Preserves exact identifiers (`stop_reason`, `PreToolUse`, `CLAUDE.md`, `--output-format json`) that standard `english` stemming mangles; avoids AGPL-3.0 copyleft of ParadeDB `pg_search`. | Upgrade lexical leg to `pg_textsearch` BM25 (`<@>` operator) keeping normalized identifier column. |
| **Embedding Model** | **`Qwen/Qwen3-Embedding-0.6B`** (1024-dim, Apache-2.0, 32K ctx, MRL + instruction-aware) | Strongest independently verified open English + Code retrieval (MTEB Eng v2 **70.70**, MTEB Code v1 **75.41**); 100% VPS-local, $0 marginal cost, no data egress. | A/B test **`voyageai/voyage-4-nano`** (340M total / 180M non-emb, Apache-2.0) — faster CPU and shares vector space with `voyage-4-large` API for zero-reindex asymmetric upgrades. |
| **Embedding Runtime (CPU)** | **HuggingFace TEI `cpu-1.10`** (`ghcr.io/huggingface/text-embeddings-inference:cpu-1.10`) | Ready HTTP `/embed` server with native support for `Qwen3-Embedding-0.6B`, `voyageai/voyage-4-nano`, and `snowflake-arctic-embed-m-v2.0`; dynamic batching. | If host CPU lacks AVX-512 and `cpu-1.10` hits `Illegal instruction`, build TEI from source for AVX2 or run `llama-server` / Ollama (`qwen3-embedding:0.6b`) / `fastembed` ONNX. |
| **Reranker** | **None on Day 1 (RRF-only)** | CPU cross-encoders cost 0.6–30 s/query; `bge-reranker-v2-m3` INT8 flips 37% of top-1 hits; `ms-marco-MiniLM-L-6-v2` gave zero MRR gain on exact code identifiers (`0.679 → 0.677`). | Flag-gate `cross-encoder/ms-marco-MiniLM-L-6-v2` (Apache-2.0, top-10 only, ~0.6 s CPU) pending a 30–50 query CCAR-F golden eval. |
| **Learner Memory** | **Purpose-built 4-layer Postgres schema + `ts-fsrs` v6.0.1 (`FSRS-7`)** | Deterministic mastery updates on **Test**/**Mock Exam** submission, explicit misconception taxonomy, exact B-tree-filtered episodic recall, session rollups. Beats Mem0 / Graphiti / Letta on ed-tech accuracy and ops simplicity. | Replay immutable `concept_review_log` via `ts-fsrs` reschedule utilities to optimize per-**Learner** FSRS weights once sufficient review volume accumulates. |
| **Prompt-Cache Strategy** | Static prefix (tools → persona → **Lesson** spec → session-start **Learner Memory** snapshot); dynamic RAG & **Widget** state at message tail | Preserves prefix-cache hits across multi-turn **Tutor** sessions (up to 90–97.5% input discount on cached tokens in Claude API; works similarly for any automatic prefix-caching provider). | Enable `ttl: "1h"` on Breakpoints 1–2 if using direct Claude API with pauses >5 min. |

**Bottom Line:** Everything runs cleanly inside **~2.7 GiB idle / ~8.7–9.7 GiB peak container RAM** (~4.3 GiB / ~10.8–11.8 GiB including Ubuntu/Docker/proxy) and **<35 GB SSD** on our single VPS — leaving **~18–25 GiB free RAM** for OS page cache and future workloads.

---

## 1. Vector & Hybrid Search Storage Comparison

### 1.1 Late-2026 PostgreSQL Ecosystem Snapshot

- **PostgreSQL versions:** PostgreSQL **19.0** shipped November 19, 2026; **18.7** (November 9, 2026, EOL November 14, 2030) and **17.12** (November 9, 2026, EOL November 8, 2029) are the mature production lines ([endoflife.date](https://endoflife.date/postgresql), [PostgreSQL Release Notes](https://www.postgresql.org/docs/release)). Pick **PostgreSQL 18** for broad extension maturity (`pgvector 1.0.0`, `pgvectorscale 0.9.1`, `pg_textsearch v1.6.1`, `pg_search v0.28.2`).
- **`pgvector 1.0.0`** shipped **December 8, 2026** (dropping PG 13/14, switching Docker defaults to Debian Trixie, enabling `hnsw.iterative_scan` by default, adding async I/O for indexes, AVX-512F portability improvements for `vector`, and F16C improvements for `halfvec`) ([pgvector CHANGELOG](https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md), [PGXN vector](https://pgxn.org/dist/vector)).
  - **Storage math & index caps:**
    - `vector(N)`: `4 * N + 8` bytes/row; HNSW index cap **2,000 dims** ([gaodong.ai](https://gaodong.ai/en/compare/4-tools/03-vector-db-compare), [byteorbit.tech](https://byteorbit.tech/blog/pgvector-docker-compose)).
    - `halfvec(N)`: `2 * N + 8` bytes/row; up to 16,000 dims stored, HNSW index cap **4,000 dims** ([PGXN vector](https://pgxn.org/dist/vector), [gaodong.ai](https://gaodong.ai/en/compare/4-tools/03-vector-db-compare)).
    - `bit(N)`: HNSW index cap **64,000 dims**; `sparsevec`: `8 * nnz + 16` bytes/row, HNSW index cap **1,000 non-zero elements** ([gaodong.ai](https://gaodong.ai/en/compare/4-tools/03-vector-db-compare), [pgvector README](https://github.com/pgvector/pgvector)).
  - **10K-chunk memory reality (1,024 dims):**
    - `vector(1024)`: `4,104 B × 10,000 ≈ 41.0 MB` raw vectors (~80–120 MB with HNSW graph overhead).
    - `halfvec(1024)`: `2,056 B × 10,000 ≈ 20.6 MB` raw vectors (~40–65 MB with HNSW graph overhead).
    - For reference, a 100K-row `vector(1024)` HNSW index measured ~8 KB/row (~820 MB); `halfvec` cuts this dramatically ([issoh.co.jp](https://www.issoh.co.jp/tech/details/19498/)). At Intercept's 500–10,000 chunks, the entire table and all indexes stay **100% resident in RAM**.

### 1.2 Filtered Vector Search & `hnsw.iterative_scan`

HNSW applies `WHERE` filters *after* collecting `hnsw.ef_search` candidates (default `40`). On selective filters (e.g., filtering by **Exam Domain** + Task Statement + `doc_version`), plain HNSW silently starves `LIMIT` ([Supabase HNSW Docs](https://supabase.com/docs/guides/ai/vector-indexes/hnsw-indexes), [pgvector.app](https://pgvector.app/filtering)).

Measured on PostgreSQL 18.6 + `pgvector 0.8.7` (100K rows, `ef_search = 40`, `LIMIT 10`, no B-tree on filter column) ([pgvector.app](https://pgvector.app/filtering)):

| Filter Selectivity | `iterative_scan = off` (Avg Rows / Recall@10) | `iterative_scan = relaxed_order` (Avg Rows / Recall@10) | Latency (p50) |
| :--- | :--- | :--- | :--- |
| 50% | 10.00 / 0.939 | 10.00 / 0.939 | 2.9 ms → 2.9 ms |
| 10% | 3.99 / 0.398 | 10.00 / 0.946 | 2.7 ms → 6.3 ms |
| 1% | 0.39 / 0.039 | 10.00 / 0.967 | 2.7 ms → 37 ms |
| 0.1% | 0.03 / 0.003 | 10.00 / 0.791 | 2.6 ms → 69 ms |

> [!WARNING]
> **Three critical `pgvector` pitfalls:**
> 1. **PG 18/19 Docker volume mount change:** Mounting `/var/lib/postgresql/data` on `pgvector/pgvector:pg18` (or `pg19`) causes the container to exit before Postgres boots. Mount **`/var/lib/postgresql`** instead ([selfhost.dev](https://selfhost.dev/blog/pgvector-docker/)).
> 2. **`pgvector 1.0.0` distance-filter regression:** Enabling `hnsw.iterative_scan` by default in 1.0.0 can cause a performance regression on queries containing an explicit distance filter (`WHERE embedding <=> $1 < 0.3`) due to Postgres executor behavior. Benchmark with `EXPLAIN (ANALYZE)` and use `SET LOCAL hnsw.iterative_scan = 'off'` or `'relaxed_order'` per transaction as needed ([PGXN vector](https://pgxn.org/dist/vector)).
> 3. **Pin the image tag & watch `--shm-size`:** Pin `pgvector/pgvector:1.0.0-pg18-trixie` (or `0.8.7-pg18-trixie` — never `0.8.2` or older, which had an HNSW vacuum corruption bug fixed in `0.8.3` and parallel HNSW buffer overflow fixed in `0.8.2`; also note CVE-2026-103484 floor of `0.8.7`) and set `--shm-size=2g` for parallel index builds ([pgvector CHANGELOG](https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md), [firstgiven.com](https://firstgiven.com/blog/pgvector-vs-qdrant), [byteorbit.tech](https://byteorbit.tech/blog/pgvector-docker-compose)).

Also note: at **500–10,000 rows** (and for per-**Learner** episodic memory rows with `WHERE learner_id = $1`), adding a plain B-tree on `(exam_domain, is_latest)` or `(learner_id, created_at DESC)` allows Postgres to run an **exact sequential/bitmap scan over the filtered subset** in a few milliseconds with **1.00 recall** and zero approximate-index under-fill ([pgvector.app](https://pgvector.app/filtering)).

### 1.3 PostgreSQL Extension Comparison (BM25 & Scale)

| Extension | Latest Release (Dec 2026) | License | PG Support | Indexing / Features | Memory & Ops Tradeoff | Fit for Intercept |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`pgvector`** | **1.0.0** (Dec 8, 2026) | PostgreSQL License | 15–19 | `vector`, `halfvec`, `bit`, `sparsevec`; HNSW, IVFFlat; iterative scans | ~30 MB idle inside PG; zero extra daemon | **Core (Day 1)** |
| **`pgvectorscale`** | **0.9.1** (Sep 4, 2026) | PostgreSQL License | 14–18 | StreamingDiskANN, Statistical Binary Quantization (SBQ), label-based Filtered DiskANN | Built in Rust (`pgrx`); shines at **10M–100M** vectors | **Skip** — massive overkill at 10K chunks ([pgvectorscale](https://github.com/timescale/pgvectorscale), [0.9.1 release](https://github.com/timescale/pgvectorscale/releases/tag/0.9.1)) |
| **`timescale/pg_textsearch`** | **v1.6.1** (Dec 2026) | **PostgreSQL License** | 17–19 | True **BM25** (`<@>` operator), Block-Max WAND top-K pushdown, `text_config='english'\|'simple'`, RLS/partition safe | Requires `shared_preload_libraries = 'pg_textsearch'`; default `pg_textsearch.memory_limit = 2GB` (lower to `256MB`–`512MB`!) | **Best Phase 2 BM25 upgrade** ([pg_textsearch releases](https://github.com/timescale/pg_textsearch/releases), [andrew.ooo](https://andrew.ooo/answers/best-postgres-vector-search-extensions-2026)) |
| **`paradedb/pg_search`** | **v0.28.2** (Dec 2026) | **AGPL-3.0** (commercial available) | 15–19 | Tantivy (Lucene-like) BM25, `pdb.source_code` (`snake_case`/`camelCase` split), `pdb.literal`, facets, native `pdb.vector` pre-filtered hybrid (beta since 0.25, recommended ≥0.27) | Heavy Rust extension + LSM segment merges (≥15 MB `work_mem` per write statement); **AGPL-3.0 copyleft** risk for SaaS | **Only if AGPL-3.0 accepted** or commercial license purchased ([ParadeDB releases](https://github.com/paradedb/paradedb/releases), [ParadeDB blog](https://www.paradedb.com/blog/hybrid-search-in-postgresql-the-missing-manual), [firstgiven.com](https://firstgiven.com/blog/pgvector-vs-qdrant)) |
| **Native `tsvector` + `pg_trgm`** | Built-in | PostgreSQL License | All | GIN full-text + trigram fuzzy/substring matching; zero extra extensions | Zero memory overhead; **caveat:** `ts_rank`/`ts_rank_cd` lack global IDF/length normalization (not BM25) | **Core (Day 1)** paired with normalized `fts_code` ([pg_trgm docs](https://www.postgresql.org/docs/current/pgtrgm.html), [firstgiven.com](https://firstgiven.com/blog/pgvector-vs-qdrant)) |

### 1.4 Why Single Postgres Beats Adding Qdrant, LanceDB, or `sqlite-vec`

| Store | Latest Release (Late 2026) | License | Hybrid BM25 + Vector | Transactions / Joins | Idle RAM / Deployment | Verdict vs Single Postgres |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **PostgreSQL + `pgvector`** | PG 18.7 / `pgvector 1.0.0` | PostgreSQL License | `tsvector`/`pg_trgm` or `pg_textsearch` + SQL RRF | **Full ACID** + joins to **Learner Memory** & curriculum tables | ~30 MB idle (1 daemon) | **Winner** — zero dual-write drift, single backup/PITR target ([selfhostatlas.com](https://selfhostatlas.com/compare/pgvector-vs-qdrant), [pistack.xyz](https://www.pistack.xyz/posts/2026-10-13-embedded-vector-search-lancedb-sqlite-vec-pgvector-guide/)) |
| **Qdrant** | **v1.20.4** (Dec 2026) | Apache-2.0 | Built-in BM25 on full-text payload (since 1.20.0) + sparse + dense + RRF/DBSF | No SQL joins; eventual sync with primary DB | ~17 MB idle + extra container, snapshots, auth | Skip — pays off at multi-million vectors, high QPS, or complex per-tenant HNSW sharding ([Qdrant releases](https://github.com/qdrant/qdrant/releases), [firstgiven.com](https://firstgiven.com/blog/pgvector-vs-qdrant)) |
| **LanceDB** | **v0.42.1** (Nov 30, 2026) | Apache-2.0 | Built-in BM25 FTS + vector + RRF reranker, prefilter default | Dataset versioning, no OLTP ACID transactions | Embedded library (Rust/Py/TS); Python 3.11+ | Skip — built for analytics/object-storage datasets & single-process agents ([LanceDB Hybrid Docs](https://docs.lancedb.com/search/hybrid-search), [xerj.org](https://xerj.org/compare/lancedb-vs-sqlite-vec-2026)) |
| **`sqlite-vec`** | **v0.1.9** (Mar 31, 2026) | Apache-2.0 | FTS5 `bm25()` + brute-force `sqlite-vec`, RRF in app code | Single-writer SQLite semantics | Pure C, zero daemon; **pre-v1**, no ANN index | Skip — Intercept already needs multi-user concurrent Postgres writes ([sqlite-vec releases](https://github.com/asg017/sqlite-vec/releases), [gaodong.ai](https://gaodong.ai/en/compare/4-tools/03-vector-db-compare)) |

> **Why `tsvector('english')` alone fails CCAR-F technical docs:**
> PostgreSQL's default parser emits overlapping tokens for hyphenated words, treats hyphen+digits (e.g., error codes like `foo-001`) as signed integers, classifies `CLAUDE.md` as a `file` token, does **not** split `camelCase` (`PreToolUse`) or `snake_case` (`stop_reason`) into component words, and strips `--` punctuation from CLI flags (`--output-format json`) ([PostgreSQL Text Search Parser Docs](https://www.postgresql.org/docs/current/textsearch-parsers.html)).
> **Fix at ingest time:** populate **two** lexical columns per chunk:
> 1. `fts_en`: `to_tsvector('english', heading_path || ' ' || context_prefix || ' ' || body)` for stemmed natural-language prose.
> 2. `fts_code`: `to_tsvector('simple', code_tokens)` where `code_tokens` is a deterministic pre-processor output containing both **raw lowercase literals** (`pretooluse`, `stop_reason`, `claude.md`, `--output-format`, `output-format`) and **split sub-tokens** (`pre`, `tool`, `use`, `stop`, `reason`, `claude`, `md`, `output`, `format`). Add a `pg_trgm` GIN index on `code_identifiers_text` for partial/typo matching (e.g., `PreTool` or `output_form`).

---

## 2. Embedding Models, CPU Serving & Reranking

### 2.1 Candidate Self-Hosted Embedding Models (No GPU)

All weights and runtimes below are CPU-compatible on Linux x86_64 with permissive licenses (avoiding Gemma-licensed `embeddinggemma-300m` and non-commercial rerankers).

| Model | Params (Non-Emb) | Dims (MRL?) | Max Ctx | License | Published Quality Benchmarks | Est. RAM (FP16 / INT8) | CPU Latency / Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **`Qwen/Qwen3-Embedding-0.6B`** ⭐ | 596M (28 layers) | **1024** (MRL 32–1024) | **32K** | Apache-2.0 | MTEB Eng v2 **70.70**, **MTEB Code v1 75.41**, MMTEB **64.33**; SciFact 69.81 (vs `bge-m3` 64.19) ([Qwen3 Report](https://raw.githubusercontent.com/QwenLM/Qwen3-Embedding/main/qwen3_embedding_technical_report.pdf), [tokenflow.dev](https://tokenflow.dev/notes/chinese-retrieval-benchmark)) | ~1.2 GB (FP16) / ~650–700 MB (ONNX INT8 / GGUF Q8_0) | ~15–50 ms (128 tok), ~50–120 ms (512 tok) ONNX/CPU. Instruction-aware queries (`Instruct: ...\nQuery:`). Native in TEI 1.10. |
| **`voyageai/voyage-4-nano`** (Runner-up) | 340M (**180M** non-emb) | 1024 / 2048* (MRL 256–2048) | **32K** | Apache-2.0 | Qwen3 bidirectional backbone; outperforms `voyage-3.5-lite`; **shared embedding space** with `voyage-4-large` / `voyage-4` / `voyage-4-lite` ([Voyage 4 Blog](https://blog.voyageai.com/2026/01/15/voyage-4/), [HF card](https://huggingface.co/voyageai/voyage-4-nano)) | ~0.7 GB (BF16) / ~0.4 GB (INT8) | Faster CPU than 0.6B (~1/3 non-emb params). Native in TEI 1.10. Enables zero-reindex hybrid upgrade later! *(Verify default dim — see note below.)* |
| **`Snowflake/snowflake-arctic-embed-m-v2.0`** | 305M (**113M** non-emb) | 768 (MRL 256) | 8,192 | Apache-2.0 | **BEIR-15 55.4** (vs `bge-m3` 48.8, `arctic-m-v1.5` 54.9) ([HF card](https://huggingface.co/Snowflake/snowflake-arctic-embed-m-v2.0), [arXiv:2412.04506](https://arxiv.org/html/2412.04506)) | ~0.6 GB (FP16) / ~0.3 GB (INT8) | Very fast on CPU due to 113M non-emb params; native in TEI 1.10. |
| **`BAAI/bge-m3`** | 568M (303M non-emb) | 1024 (dense + sparse + multi-vec) | 8,192 | MIT | BEIR-15 48.8, MIRACL 56.8; MMTEB 59.56; SciFact dense 64.19 ([arXiv:2412.04506](https://arxiv.org/html/2412.04506), [tokenflow.dev](https://tokenflow.dev/notes/chinese-retrieval-benchmark)) | ~2.3 GB (FP32) / ~1.2–1.4 GB (INT8) | ~20–35 ms (TEI), ~28–46 ms (ONNX), ~50–95 ms (Ollama). Sparse weights exceed pgvector's `sparsevec` 1,000-nnz HNSW cap on long chunks! |
| **`nomic-ai/nomic-embed-text-v1.5`** | 137M | 768 (MRL 64–768) | 8,192 | Apache-2.0 | BEIR 53.3 ([voxa.host](https://voxa.host/blog/embedding-model-on-cpu), [opencode eval](https://raw.githubusercontent.com/robertn702/opencode-episodic-memory/HEAD/docs/embedding-model-eval.md)) | ~0.3–0.5 GB | **9.6 ms/query**, 220 ms/chunk (q8 ONNX CPU) ([opencode eval](https://raw.githubusercontent.com/robertn702/opencode-episodic-memory/HEAD/docs/embedding-model-eval.md)). Good lightweight baseline, trails Qwen3-0.6B on code. |
| **`Alibaba-NLP/gte-modernbert-base`** | 149M | 768 | 8,192 | Apache-2.0 | MTEB v2 retr 57.0, **CoIR 71.5** (code) ([opencode eval](https://raw.githubusercontent.com/robertn702/opencode-episodic-memory/HEAD/docs/embedding-model-eval.md)) | ~0.3–0.6 GB | **8.0 ms/query**, 317 ms/chunk (q8 ONNX CPU). Strong tiny code alternative. |
| **`BAAI/bge-small-en-v1.5`** | 33.4M | 384 | **512** | MIT | MTEB v1 retr 51.68 ([HF card](https://huggingface.co/BAAI/bge-small-en-v1.5)) | ~130 MB | **4.3 ms/query**, 50 ms/chunk (q8 ONNX CPU). Short 512-tok cap and weaker code nuance; skip unless severely CPU-constrained. |
| **`BAAI/bge-base-en-v1.5`** | 109.5M | 768 | **512** | MIT | MTEB v1 retr 53.25 ([HF card](https://huggingface.co/BAAI/bge-base-en)) | ~440 MB | ~960 chunks/s INT8 on 56-core Xeon ([voxa.host](https://voxa.host/blog/embedding-model-on-cpu)). Outclassed by modern 8K–32K models. |
| **`Qwen/Qwen3-Embedding-4B`** | 4.02B (36 layers) | 2560 (MRL 32–2560) | 32K | Apache-2.0 | MTEB Eng v2 **74.60**, MTEB Code v1 **80.06** ([Qwen3 Report](https://raw.githubusercontent.com/QwenLM/Qwen3-Embedding/main/qwen3_embedding_technical_report.pdf)) | **2.3–2.5 GB** (Q4_K_M) / **4.3–4.5 GB** (Q8_0) + 1.5 GB ctx | **3.5–6.0 s** per 500-tok passage (Q4_K_M CPU) / **5.5–9.0 s** (Q8_0 CPU). **Too slow for interactive Tutor RAG on CPU.** |

*\*Note on `voyage-4-nano` default dimension:* [Voyage AI's Docs](https://docs.voyageai.com/docs/embeddings) and [HF card](https://huggingface.co/voyageai/voyage-4-nano) list **1024 (default), 256, 512, 2048**, while a [MongoDB Docs overview page](https://www.mongodb.com/docs/voyageai/models/) lists `512 (default), 128, 256`. Always verify output tensor shape and pass explicit dimension truncation before creating the Postgres `halfvec(1024)` column.

**Recommendation:** Default to **`Qwen/Qwen3-Embedding-0.6B`** (`halfvec(1024)`, instruction-aware query prefixing, **L2-normalized**). At ingest time, **10,000 chunks** takes only ~10–25 minutes *once* on 6 CPU cores (and incremental doc updates take seconds); single interactive queries finish in **~20–60 ms** on CPU. Benchmark `voyageai/voyage-4-nano` (faster CPU + Voyage 4 shared space) and `Snowflake/snowflake-arctic-embed-m-v2.0` on a 30–50 query CCAR-F golden set before locking the final production index.

### 2.2 CPU Serving Runtime Comparison

| Runtime | Image / Install Footprint | Supported Target Models | CPU Performance & Operational Tradeoffs |
| :--- | :--- | :--- | :--- |
| **HuggingFace TEI (`cpu-1.10`)** ⭐ | Docker `ghcr.io/huggingface/text-embeddings-inference:cpu-1.10` ([TEI README](https://github.com/huggingface/text-embeddings-inference)) | Native: `Qwen3-Embedding-0.6B`, `voyageai/voyage-4-nano`, `snowflake-arctic-embed-m-v2.0`, `nomic-embed-text-v1.5`, `v2-moe` | Dedicated Rust HTTP server (`/embed`, `/rerank`), dynamic batching (`--max-batch-tokens 16384`), healthchecks, model volume caching. **SIMD caveat:** prebuilt CPU image may require AVX-512 on some builds; check `lscpu \| grep -E "avx2\|avx512f"` first and fall back to source build if `Illegal instruction` occurs ([TEI GitHub](https://github.com/huggingface/text-embeddings-inference/releases)). |
| **Ollama (`/api/embed`)** | Single daemon; supports `qwen3-embedding:0.6b` GGUF | Broad GGUF catalog (incl. `qwen3-embedding:0.6b`, `bge-m3`, `nomic-embed-text`) | Simplest setup, L2-normalized outputs ([Ollama Embed Docs](https://docs.ollama.com/api/embed)). Slightly higher per-request latency overhead than TEI on encoder models (~50–95 ms vs ~20–35 ms for `bge-m3`). **No `/rerank` endpoint.** |
| **`llama-server` (`llama.cpp`)** | Lightweight C++ binary / container | `Qwen/Qwen3-Embedding-0.6B-GGUF:Q8_0` | Very fast AVX2/AVX-512 CPU fallback, OpenAI-compatible `/v1/embeddings` and `/v1/rerank` (`--embedding --pooling rank`), tiny memory footprint. |
| **`fastembed` (Python ONNX)** | **62.9 MB** x86_64 wheel (vs **3.14 GB** PyTorch `sentence-transformers`!), **0.47 s** cold start ([criodo.com](https://resources.criodo.com/tested/fastembed-benchmark)) | `bge-small/base`, `nomic`, `multilingual-e5`, sparse BM25/SPLADE, MiniLM rerankers ([FastEmbed](https://github.com/qdrant/fastembed)) | Zero PyTorch bloat; great for lightweight batch ingestion scripts, **but** check model registry before picking (`Qwen3-Embedding-0.6B` / `voyage-4-nano` may require custom ONNX export). Note ARM vs x86 parity caveat — always benchmark INT8 on your target CPU. |
| **Transformers.js v4 (Node)** | In-process inside Node v26 | `onnx-community/*` (`bge-small`, `nomic-embed-text-v1.5`) ([Promptfoo Docs](https://www.promptfoo.dev/docs/providers/transformers/)) | Avoids extra container, but shares Node event loop/heap with web API and lacks TEI's batching/isolation. |

> **CPU Throughput Tuning Rule:** Sequence length dominates transformer CPU cost (attention grows super-linearly; 512 tokens costs >2× a 256-token chunk) ([voxa.host](https://voxa.host/blog/embedding-model-on-cpu)). INT8 quantization yields up to 4× CPU throughput on AVX-512 VNNI hosts with <1.55% retrieval drop on bi-encoders (though verify — dynamic INT8 *hurts* cross-encoder rerankers!).

### 2.3 CPU Reranker Feasibility vs RRF-Only

| Reranker | Params | License | Measured CPU Latency | Quality / Caveat | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **RRF-only (Hybrid `k=60`)** | 0 | — | **~0 ms** overhead | Beat dense-only (17/30 vs 15/30 hit@1) ([bigiron.cc](http://www.bigiron.cc/guides/adding-a-reranker-to-local-rag-when-a-cross-encoder-pays-for-itself)) | **Ship Day 1** |
| `cross-encoder/ms-marco-MiniLM-L-6-v2` | 22.7M | Apache-2.0 | **0.6 s** (top-10) / **1.9 s** (top-30) ([bigiron.cc](http://www.bigiron.cc/guides/adding-a-reranker-to-local-rag-when-a-cross-encoder-pays-for-itself), [RecallRun](https://recallrun.dev/posts/rag-reranking-when-worth-it)) | On 2,908 FastAPI doc chunks: heading MRR **+0.179** (`0.710→0.889`), **exact code identifier MRR 0.679 → 0.677 (no gain!)** ([RecallRun](https://recallrun.dev/posts/rag-reranking-when-worth-it)) | Optional flag-gated Phase 2 (top-10 only) |
| `cross-encoder/mmarco-mMiniLMv2-L12-H384-v1` | 118M | Apache-2.0 | **0.40 s** (10 docs ONNX int8) / **3.5 s** (30 docs, 12 cores) ([bge-reranker-api](https://github.com/rahulnitb/bge-reranker-api), [zk2 ADR-0016](https://github.com/zk2/zk2-rag-platform/blob/main/docs/adr/0016-cpu-reranking.md)) | Unnecessary multilingual weight for English CCAR-F docs | Skip |
| `BAAI/bge-reranker-v2-m3` | 568M | Apache-2.0 | **6.1 s** (10 docs int8) / **30 s** (30 docs, 12 cores) ([bge-reranker-api](https://github.com/rahulnitb/bge-reranker-api), [zk2 ADR-0016](https://github.com/zk2/zk2-rag-platform/blob/main/docs/adr/0016-cpu-reranking.md)) | **Dynamic INT8 dropped top-1 overlap to 0.625** (37% top-1 flips!) ([bge-reranker-v2-m3-onnx](https://huggingface.co/a-ivanovitch/bge-reranker-v2-m3-onnx)) | **Do not use on CPU** |
| `Qwen/Qwen3-Reranker-0.6B` | 596M | Apache-2.0 | **11.0 s** (10 docs FP32) ([bge-reranker-api](https://github.com/rahulnitb/bge-reranker-api)) | Standard INT8 breaks accuracy; requires FP32 | **Do not use on CPU** |
| `jinaai/jina-reranker-v2-base-multilingual` | 278M | **CC-BY-NC-4.0** | 1.6 s (10 docs int8) ([bge-reranker-api](https://github.com/rahulnitb/bge-reranker-api)) | **Non-commercial license** | **Reject (license)** |

### 2.4 External Embedding API Baseline Comparison

| Provider / Model | Price per 1M Tokens | Free Tier / Batch | Dims / Ctx | Data Retention & Privacy | Tradeoff vs Self-Hosted VPS |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Self-Hosted TEI (`Qwen3-Embedding-0.6B`)** | **$0.00** | Unlimited | 1024 (MRL) / 32K | **100% VPS-local, zero egress** | Uses ~1.2 GB RAM + CPU spikes on ingest; aligns with project preference to keep everything on VPS. |
| **Voyage `voyage-4-lite`** | **$0.02** | **200M free tokens**; 33% Batch API discount | 1024 (256–2048) / 32K | Zero-day retention **only after dashboard Opt-Out** (paid method required) ([Voyage Pricing](https://docs.voyageai.com/docs/pricing), [Voyage Embeddings](https://docs.voyageai.com/docs/embeddings)) | Tiny cost (<$0.05/mo at MVP scale), external dependency + network RTT + privacy opt-out step. |
| **Voyage `voyage-4`** / **`voyage-4-large`** / **`voyage-code-4`** | **$0.06** / **$0.12** / **$0.12** | **200M free tokens**; 33% Batch discount | 1024 (256–2048) / 32K | Same opt-out required ([Voyage Pricing](https://docs.voyageai.com/docs/pricing)) | **Unique hybrid trick:** embed static docs *once* with `voyage-4-large` (free tier) and query locally with `voyage-4-nano` via shared embedding space ([Voyage 4 Blog](https://blog.voyageai.com/2026/01/15/voyage-4/)). |
| **OpenAI `text-embedding-3-small`** | **$0.02** | None (pay-as-you-go) | 1536 (reducible) / 8,192 | **Not used for training**; 30-day abuse logs (ZDR enterprise-only) ([OpenAI Pricing](https://developers.openai.com/api/docs/pricing), [OpenAI Embeddings](https://developers.openai.com/api/docs/guides/embeddings)) | Lower MTEB than `Qwen3-Embedding-0.6B` (62.3% MTEB v1) and adds external vendor + 30-day retention. |
| **OpenAI `text-embedding-3-large`** | **$0.13** | None | 3072 (reducible) / 8,192 | Same ([OpenAI Pricing](https://developers.openai.com/api/docs/pricing)) | Exceeds pgvector `vector` 2,000-dim HNSW cap unless reduced or cast to `halfvec(3072)`. |

**Takeaway:** External APIs cost pennies per month, so the decision is **data sovereignty + simplicity + zero external failure mode**, not cost. Stay **100% VPS-local** with `Qwen3-Embedding-0.6B` (or `voyage-4-nano` if you want the option to asymmetrically upgrade corpus vectors later without re-indexing).

---

## 3. Recommended Hybrid RAG Pipeline (CCAR-F Docs)

### 3.1 Heading-Aware + Contextual Chunking

Anthropic's **Contextual Retrieval** benchmark showed that prepending a concise 50–100 token situational header to each chunk before embedding + BM25 indexing cuts top-20 retrieval failures by **49%** via RRF (and **67%** when paired with reranking) ([Anthropic Contextual Retrieval](https://www.anthropic.com/research/contextual-retrieval)).

For official Anthropic documentation, Claude Code docs, Agent SDK references, and CCAR-F curriculum:
1. **Structure-aware Markdown splitter:** Split on `h1`/`h2`/`h3` boundaries. **Never split inside fenced code blocks** (` ``` `), JSON schemas, or CLI flag tables; if a table splits across chunks, repeat its header row.
2. **Target chunk size:** **250–512 tokens** (~1,000–2,000 chars), ~50-token overlap only across long prose paragraphs. Smaller chunks keep CPU embedding fast and reduce noise per hit.
3. **Contextual header (ingest time):** Prepend deterministic breadcrumb + optional one-time LLM context summary (`Exam Domain 3 > Claude Code Hooks > PreToolUse exit codes (doc v2026-12)`). At 500–10,000 chunks, generating context headers once with prompt caching costs <$1 total.
4. **Dual lexical normalization:** Store `fts_en` (`english` stemmer) alongside `fts_code` (`simple` config over raw literals + `snake_case`/`camelCase`/flag splits) and `code_identifiers` (`text[]`).
5. **Metadata columns for filtering:** `source_type` (`anthropic_docs`, `claude_code_docs`, `agent_sdk`, `exam_guide`, `curriculum`), `exam_domain` (`1..5`), `task_statement` (`'1.3'`), `exam_scenarios` (`text[]`), `doc_url`, `doc_version`, `content_hash`, `fetched_at`, `is_latest` (`boolean` with partial index `WHERE is_latest = true`).

### 3.2 Postgres Schema & Hybrid RRF Query (`pgvector 1.0.0`)

```sql
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE rag_chunks (
    id                 bigserial PRIMARY KEY,
    source_type        text NOT NULL,
    doc_url            text NOT NULL,
    doc_version        text NOT NULL,
    is_latest          boolean NOT NULL DEFAULT true,
    exam_domain        smallint CHECK (exam_domain BETWEEN 1 AND 5),
    task_statement     text,
    exam_scenarios     text[] NOT NULL DEFAULT '{}',
    heading_path       text NOT NULL,
    context_prefix     text NOT NULL DEFAULT '',
    body               text NOT NULL,
    code_identifiers   text[] NOT NULL DEFAULT '{}',
    code_id_text       text NOT NULL DEFAULT '', -- joined raw + split tokens
    fts_en             tsvector GENERATED ALWAYS AS (
        to_tsvector('english', heading_path || ' ' || context_prefix || ' ' || body)
    ) STORED,
    fts_code           tsvector GENERATED ALWAYS AS (
        to_tsvector('simple', code_id_text)
    ) STORED,
    embedding          halfvec(1024) NOT NULL,   -- Qwen3-Embedding-0.6B (L2-normalized)
    content_hash       text NOT NULL,
    fetched_at         timestamptz NOT NULL DEFAULT now()
);

-- Indexes (sized for 500–10K chunks; all stay RAM-resident)
CREATE INDEX rag_chunks_emb_hnsw ON rag_chunks
    USING hnsw (embedding halfvec_cosine_ops) WITH (m = 16, ef_construction = 64)
    WHERE is_latest = true;
CREATE INDEX rag_chunks_fts_en_gin   ON rag_chunks USING gin (fts_en) WHERE is_latest = true;
CREATE INDEX rag_chunks_fts_code_gin ON rag_chunks USING gin (fts_code) WHERE is_latest = true;
CREATE INDEX rag_chunks_code_trgm    ON rag_chunks USING gin (code_id_text gin_trgm_ops) WHERE is_latest = true;
CREATE INDEX rag_chunks_domain_idx   ON rag_chunks (exam_domain, task_statement) WHERE is_latest = true;
CREATE UNIQUE INDEX rag_chunks_dedup ON rag_chunks (doc_url, doc_version, content_hash);
```

Single-roundtrip hybrid query with **Reciprocal Rank Fusion (`k = 60`)** (adapted from the official [`pgvector-python` RRF pattern](https://github.com/pgvector/pgvector-python/blob/master/examples/hybrid_search/rrf.py)):

```sql
BEGIN;
SET LOCAL hnsw.iterative_scan = 'relaxed_order'; -- explicit for 0.8.x & 1.0.x parity
SET LOCAL hnsw.ef_search = 100;

WITH semantic AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY embedding <=> $1::halfvec(1024)) AS rnk
    FROM rag_chunks
    WHERE is_latest = true
      AND ($4::smallint IS NULL OR exam_domain = $4)
    ORDER BY embedding <=> $1::halfvec(1024)
    LIMIT 30
),
lexical_en AS (
    SELECT id, ROW_NUMBER() OVER (ORDER BY ts_rank_cd(fts_en, websearch_to_tsquery('english', $2)) DESC) AS rnk
    FROM rag_chunks
    WHERE is_latest = true
      AND ($4::smallint IS NULL OR exam_domain = $4)
      AND fts_en @@ websearch_to_tsquery('english', $2)
    LIMIT 30
),
lexical_code AS (
    SELECT id, ROW_NUMBER() OVER (
        ORDER BY (
            CASE WHEN fts_code @@ plainto_tsquery('simple', $3) THEN 1.0 ELSE 0.0 END
            + similarity(code_id_text, $3)
        ) DESC
    ) AS rnk
    FROM rag_chunks
    WHERE is_latest = true
      AND ($4::smallint IS NULL OR exam_domain = $4)
      AND (fts_code @@ plainto_tsquery('simple', $3) OR code_id_text % $3)
    LIMIT 30
),
fused AS (
    SELECT
        COALESCE(s.id, e.id, c.id) AS id,
        COALESCE(1.0 / (60 + s.rnk), 0.0)
        + COALESCE(0.8 / (60 + e.rnk), 0.0)
        + COALESCE(1.2 / (60 + c.rnk), 0.0) AS rrf_score
    FROM semantic s
    FULL OUTER JOIN lexical_en e   ON s.id = e.id
    FULL OUTER JOIN lexical_code c ON COALESCE(s.id, e.id) = c.id
)
SELECT rc.id, rc.doc_url, rc.heading_path, rc.body, rc.doc_version, f.rrf_score
FROM fused f
JOIN rag_chunks rc ON rc.id = f.id
ORDER BY f.rrf_score DESC
LIMIT 6;
COMMIT;
```

> **Note on query weights & `pg_textsearch` upgrade:** Start with `1.0 / 0.8 / 1.2` (slightly boosting exact code/flag hits; tune against a 30–50 query CCAR-F golden set). When upgrading `lexical_en` to `timescale/pg_textsearch`, replace `ts_rank_cd` with `ORDER BY body <@> to_bm25query($2, 'rag_chunks_bm25')` (lower/more negative score = stronger BM25 match) and lower `pg_textsearch.memory_limit` to `256MB` or `512MB`. Remember: `SET LOCAL` prevents state leaking across pooled connections ([issoh.co.jp](https://www.issoh.co.jp/tech/details/19498/)).

---

## 4. Longitudinal Learner Memory Architecture

### 4.1 Framework Comparison: Custom Postgres vs Mem0 vs Zep/Graphiti vs Letta

| Approach | License | Extra Infrastructure & RAM | Write / Read Latency (Measured) | Fit for Educational Mastery Tracking | Verdict |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Custom 4-layer Postgres + `ts-fsrs`** ⭐ | MIT / PG | **Zero** (uses existing PG 18 + `pgvector`) | **0 ms** LLM write on hot path; <10 ms read; deterministic **Test** updates | **Exact fit:** tracks mastery decay (`R`, `S`, `D`), recurring misconceptions, distractor links, **Exam Domain** rollups, and episodic breakthroughs | **Winner** |
| **Mem0** (self-hosted server) | Apache-2.0 | FastAPI + PG/`pgvector` (+ optional Neo4j/dashboard): **2–4 GB+ RAM**; hybrid BM25 + entity search needs `[nlp]` + spaCy | **1.52 s** ingest / **38 ms** search (`Mem0 2.1.0`) ([Effloow](https://effloow.com/articles/mem0-zep-letta-agent-memory-latency-benchmark-2026)) | Poor fit: April 2026 algorithm moved to **single-pass ADD-only extraction** (no UPDATE/DELETE during extraction — pushes conflict resolution onto app code); no spaced-repetition or misconception taxonomy ([aiagentmemory.org](https://aiagentmemory.org/articles/llm-memory-comparison/), [Mem0 Server README](https://github.com/mem0ai/mem0/blob/main/server/README.md)) | **Skip** — solves generic chat facts, not mastery state |
| **Zep / Graphiti** | Graphiti: Apache-2.0 (Zep CE **discontinued Apr 2, 2025**) | Graphiti + **Neo4j (2–8 GB JVM RAM)** or **FalkorDB (2–4 GB RAM in-memory Redis-backed)**; no Kuzu driver in README ([Zep blog](https://blog.getzep.com/announcing-a-new-direction-for-zeps-open-source-strategy), [aiagentmemory.org](https://aiagentmemory.org/articles/llm-memory-comparison/)) | **3.65 s** ingest / **163 ms** search (`Graphiti 0.30.2`) ([Effloow](https://effloow.com/articles/mem0-zep-letta-agent-memory-latency-benchmark-2026)) | Overkill: heavy entity-resolution LLM calls per episode; extra graph DB operations; weak fit for structured numeric mastery decay | **Skip** — never deploy deprecated Zep CE |
| **Letta** (f.k.a. MemGPT) | Apache-2.0 | V1 Docker API server is **retired/archived**; active repo is `letta-ai/letta-code` (git-backed MemFS agent harness) ([Letta Docker Docs](https://docs.letta.com/v1-sdk/docker), [letta-ai/letta](https://github.com/letta-ai/letta), [letta-code](https://github.com/letta-ai/letta-code)) | **0.37 s** ingest / **318 ms** search (`Letta 0.11.7`) ([Effloow](https://effloow.com/articles/mem0-zep-letta-agent-memory-latency-benchmark-2026)) | Wrong abstraction: couples runtime, tools, prompts, and memory for autonomous single agents — not a multi-tenant ed-tech relational store | **Skip** |

### 4.2 Pedagogical Modeling: FSRS-7 (`ts-fsrs` v6.0.1) vs BKT

- **Why standard BKT falls short alone:** Bayesian Knowledge Tracing (Corbett & Anderson, 1995) treats each skill as a binary latent state (`unlearned` / `learned`) with 4 EM-fitted parameters (`p(L_0), p(T), p(S), p(G)`). Standard BKT **omits forgetting and the spacing effect**, requires large student-level datasets to avoid parameter non-identifiability and degeneracy (in one ASSISTments evaluation, **11 of 110 skills produced degenerate parameters** and 36 had `guess > 0.3`), and longitudinal evaluations show BKT/BKT-F struggle under forward time-based cross-validation ([ACM KT Survey](https://dl.acm.org/doi/fullHtml/10.1145/3569576), [ScienceDirect 2025/2026](https://www.sciencedirect.com/science/article/pii/S1560429226000776), [BKT Empirical Repo](https://github.com/Ayushikamishra02/Bayesian-Knowledge-Tracing-BKT-)).
- **Why FSRS via `ts-fsrs` v6.0.1 wins for Intercept:**
  - Package: **`ts-fsrs@6.0.1`** (MIT, published **November 22, 2026**, TypeScript-native, supports FSRS-3 through **FSRS-7**) ([npm ts-fsrs](https://www.npmjs.com/package/ts-fsrs), [ts-fsrs Updates](https://open-spaced-repetition.github.io/ts-fsrs/updates)).
  - **FSRS-7 (default in `DefaultScheduler()`):** Uses **34 weights**, **dual stability** (`stability` for long-term decay + `stabilityFast` for short-term same-session decay), and **native fractional-day intervals** — ideal for Intercept, where a **Learner** misses a concept in a **Test**, gets coached in a **Lesson** minutes later, and revisits it days later during a **Mock Exam** ([ts-fsrs Updates](https://open-spaced-repetition.github.io/ts-fsrs/updates), [ts-fsrs docs](https://open-spaced-repetition.github.io/ts-fsrs)).
  - **Crucial design rule:** Store **both** the mutable card state (`stability`, `stability_fast`, `difficulty`, `reps`, `lapses`, `due_at`, `last_reviewed_at`) **and** an append-only `concept_review_log`. That lets us replay history with `ts-fsrs` reschedule utilities if we ever migrate models or optimize weights per **Learner**.
  - **Deterministic rating mapping (no LLM needed for Tests):**
    - Incorrect answer / repeated misconception → `Rating.Again`
    - Correct after hint / long hesitation / low confidence → `Rating.Hard`
    - Correct unassisted on first try → `Rating.Good`
    - Fast correct across novel **Exam Scenario** transfer → `Rating.Easy`
  - Pair FSRS retrievability `R = forgettingCurve(state, elapsedDays)` with a simple rolling accuracy EMA (`mastery_band`: `unseen | fragile | developing | solid | exam_ready`) so the UI and **Tutor** distinguish *"never tested"* from *"forgotten after 14 days"*.

### 4.3 Recommended 4-Layer Learner Memory Schema

```sql
-- Layer 1: FSRS-7 Concept Mastery Ledger (one row per Learner × CCAR-F concept)
CREATE TABLE learner_concept_state (
    learner_id        uuid NOT NULL,
    concept_id        text NOT NULL,       -- e.g. 'd1.agentic_loop.stop_reason'
    exam_domain       smallint NOT NULL CHECK (exam_domain BETWEEN 1 AND 5),
    model_version     text NOT NULL DEFAULT 'FSRS-7',
    stability         double precision NOT NULL DEFAULT 0,
    stability_fast    double precision NOT NULL DEFAULT 0, -- required by FSRS-7
    difficulty        double precision NOT NULL DEFAULT 0,
    reps              integer NOT NULL DEFAULT 0,
    lapses            integer NOT NULL DEFAULT 0,
    correct_streak    integer NOT NULL DEFAULT 0,
    accuracy_ema      real NOT NULL DEFAULT 0,
    last_reviewed_at  timestamptz,
    due_at            timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (learner_id, concept_id)
);
CREATE INDEX lcs_due_idx ON learner_concept_state (learner_id, due_at);

-- Immutable review log for FSRS-7 replay / weight calibration
CREATE TABLE concept_review_log (
    id                bigserial PRIMARY KEY,
    learner_id        uuid NOT NULL,
    concept_id        text NOT NULL,
    source_type       text NOT NULL,       -- 'test_item' | 'mock_exam' | 'tutor_check'
    source_id         text NOT NULL,
    rating            smallint NOT NULL CHECK (rating BETWEEN 1 AND 4),
    is_correct        boolean,
    selected_option   text,
    elapsed_days      double precision NOT NULL,
    reviewed_at       timestamptz NOT NULL DEFAULT now(),
    raw_state_after   jsonb NOT NULL
);
CREATE INDEX crl_learner_idx ON concept_review_log (learner_id, concept_id, reviewed_at DESC);

-- Layer 2: Structured Misconception Taxonomy & Per-Learner Tracker
CREATE TABLE misconceptions (
    code              text PRIMARY KEY,    -- e.g. 'MIS-HOOK-02'
    exam_domain       smallint NOT NULL,
    concept_id        text NOT NULL,
    title             text NOT NULL,
    remediation_hint  text NOT NULL
);

CREATE TABLE learner_misconceptions (
    learner_id        uuid NOT NULL,
    misconception_code text NOT NULL REFERENCES misconceptions(code),
    status            text NOT NULL CHECK (status IN ('active', 'remediated', 'regressed')),
    occurrence_count  integer NOT NULL DEFAULT 1,
    first_seen_at     timestamptz NOT NULL DEFAULT now(),
    last_seen_at      timestamptz NOT NULL DEFAULT now(),
    resolved_at       timestamptz,
    last_evidence_ref text,
    PRIMARY KEY (learner_id, misconception_code)
);

-- Layer 3: Episodic Tutoring Recall (exact B-tree filter + vector scan per Learner)
CREATE TABLE learner_episodes (
    id                bigserial PRIMARY KEY,
    learner_id        uuid NOT NULL,
    session_id        uuid NOT NULL,
    concept_id        text,
    exam_domain       smallint,
    episode_kind      text NOT NULL,       -- 'confusion' | 'breakthrough' | 'analogy_worked' | 'question'
    summary           text NOT NULL,       -- 1-3 sentences, concise
    embedding         halfvec(1024) NOT NULL,
    importance        smallint NOT NULL DEFAULT 2 CHECK (importance BETWEEN 1 AND 5),
    created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX le_learner_time_idx ON learner_episodes (learner_id, created_at DESC);
-- Skip HNSW on learner_episodes unless total rows cross ~50K+ or per-Learner rows exceed ~2,000;
-- exact scan inside WHERE learner_id = $1 is <2 ms with 1.0 recall!

-- Layer 4: Cross-Session Summary Rollups
CREATE TABLE tutor_session_summaries (
    session_id        uuid PRIMARY KEY,
    learner_id        uuid NOT NULL,
    topic_id          text,
    lesson_id         text,
    strengths         jsonb NOT NULL DEFAULT '[]',
    weak_spots        jsonb NOT NULL DEFAULT '[]',
    summary_text      text NOT NULL,
    recommended_next  text,
    ended_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tss_learner_idx ON tutor_session_summaries (learner_id, ended_at DESC);
```

### 4.4 Read/Write Lifecycle & Prompt-Cache Prefix Preservation

Anthropic's official prompt caching rules enforce **byte-exact prefix matching** in strict order: `tools` → `system` → `messages`. Changing even **one byte** at position `N` invalidates position `N` and everything after it. The API supports up to **4 explicit `cache_control` breakpoints**, default **5-minute TTL** (`1.25×` write) and optional **1-hour TTL** (`2×` write), with cache reads billed at **`0.1×`** (`0.05×` on Opus/Sonnet 5.5, `0.025×` on Fable/Mythos 5.1/5.2). Longer TTLs (`1h`) must precede shorter TTLs (`5m`). Minimum cacheable lengths are **512 tokens** (5.x/5.5 models), **1,024** (Sonnet 4.6/5, Opus 4.8), **2,048** (Opus 4.7), or **4,096** (Haiku 4.5, Opus 4.5/4.6) — shorter prefixes silently skip caching without error ([Anthropic Prompt Caching Docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).

```mermaid
flowchart TD
    subgraph PREFIX ["Cached Prompt Prefix (Immutable During Session)"]
        BP1["Breakpoint 1 (1h TTL): Tools + Static Tutor Persona & CCAR-F Rules"]
        BP2["Breakpoint 2 (1h TTL): Active Lesson Spec & Concept Objectives"]
        BP3["Breakpoint 3 (5m TTL): Session-Start Learner Memory Snapshot (~300–600 tok)"]
        BP4["Breakpoint 4 (5m TTL): Prior Conversation Turns (append-only)"]
        BP1 --> BP2 --> BP3 --> BP4
    end

    subgraph TAIL ["Uncached Per-Turn Tail (User Message)"]
        RAG["Retrieved CCAR-F Doc Chunks (Hybrid RRF Top 6)"]
        WSTATE["Current Widget State Snapshot + Learner Turn"]
        EPI["Optional Relevant Past Episodes (learner_id exact scan)"]
    end

    subgraph ASYNC ["Post-Turn Async Path (Postgres Queue — Zero Redis)"]
        Q["job_queue table (e.g. pg-boss)"]
        EXT["Cheap Extraction Call (strict JSON schema)"]
        DB["Update learner_episodes, learner_misconceptions, session summary"]
        Q --> EXT --> DB
    end

    BP4 --> RAG --> WSTATE --> EPI
    WSTATE -. "after stream finishes" .-> Q
```

1. **Session Start (Pre-Turn Compile):** Query `learner_concept_state` (compute FSRS-7 `retrievability` live, pull weakest 5 concepts + due reviews), top 5 `active` `learner_misconceptions`, and the last 2 `tutor_session_summaries`. Render deterministically (sorted keys, no volatile wall-clock timestamps!) into **Breakpoint 3** (~300–600 tokens). **Never mutate Breakpoint 3 mid-session** — even if the **Learner** takes a **Test** mid-chat, inject that event as a new message at the tail, and rebuild Breakpoint 3 only at a natural session break.
2. **Per-Turn Hot Path:** Run TEI `/embed` (~20–60 ms CPU) + Postgres Hybrid RRF query (~5–15 ms) + optional exact `learner_episodes` scan (~2 ms) in parallel. Place retrieved chunks + live **Widget** state JSON at the **tail** inside the latest user turn. (If **Tutor** runs through an OpenAI-compatible gateway such as LithosAI/Kimi rather than direct Anthropic API, verify whether `cache_control` passes through; keeping static prefix first and dynamic data at the tail still maximizes automatic prefix caching on every provider.)
3. **Synchronous Test Path:** Submitting a **Test** or **Mock Exam** item executes `ts-fsrs` deterministically and commits `learner_concept_state` + `concept_review_log` + distractor-linked `learner_misconceptions` in **one ACID transaction** (0 LLM calls, <5 ms).
4. **Post-Turn Async Extraction:** Enqueue completed turns into a Postgres-backed job queue (`pg-boss` or simple `SKIP LOCKED` worker table — no Redis needed). A background worker invokes a cheap model with strict JSON schema validation to record concise `learner_episodes`, tag observed misconception codes (validated against `misconceptions.code`, rejecting hallucinations), and write `tutor_session_summaries` on idle/session end.

---

## 5. Single-VPS Resource Budget & Docker Topology

Measured host capacity: **8 vCPU · 31 GiB RAM (~28 GiB available) · 350 GB free SSD · Docker 29.1.3**.

| Service | Container / Runtime | vCPU Limit | Idle RAM | Peak RAM | Disk Footprint |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **OS + Docker + Caddy/Nginx** | Ubuntu 24.04 + systemd | shared | 1.6 GiB | 2.1 GiB | ~12 GB |
| **PostgreSQL 18.7 + `pgvector 1.0.0`** | `pgvector/pgvector:1.0.0-pg18-trixie` (`--shm-size=2g`, `shared_buffers=4GB`, `work_mem=32MB`, `maintenance_work_mem=1GB`, `effective_cache_size=12GB`) | 2–4 (unpinned burst) | ~1.0 GiB | ~5.0–6.0 GiB | ~5–15 GB (incl. WAL + local backups) |
| **Embedding Server (CPU)** | `ghcr.io/huggingface/text-embeddings-inference:cpu-1.10` (`Qwen/Qwen3-Embedding-0.6B`, `--max-batch-tokens 16384`) | `--cpus=6` (leaves 2 vCPU headroom) | ~1.2 GiB | ~2.2 GiB (ingest batching) | ~3–4 GB (model weights cache) |
| **Intercept App + Async Worker** | Node v26.15 (web/API + Postgres-backed `SKIP LOCKED` worker) | 2 (shared) | ~0.5 GiB | ~1.5 GiB | ~2 GB |
| **Optional `pg_textsearch` BM25** | Phase 2 (`pg_textsearch.memory_limit = 512MB`) | — | +0.1 GiB | +0.5 GiB | +0.1 GB |
| **Total (excl. Phase 2 `pg_textsearch`)** | **3 containers + proxy** | **8 vCPU** | **~4.3 GiB** | **~10.8–11.8 GiB** | **~22–33 GB (<10% SSD)** |
| **Total (incl. Phase 2 `pg_textsearch`)** | **3 containers + proxy** | **8 vCPU** | **~4.4 GiB** | **~11.3–12.3 GiB** | **~22–33 GB (<10% SSD)** |
| **Free Headroom (of 31 GiB total)** | — | — | **~26.6 GiB** | **~18.7–20.2 GiB** | **~315 GB+** |

### Critical Docker Compose Gotchas to Bake In
1. PG 18 volume mount **must** be `/var/lib/postgresql` (not `/var/lib/postgresql/data`) ([selfhost.dev](https://selfhost.dev/blog/pgvector-docker/)).
2. Add `--shm-size=2g` on Postgres to avoid `"No space left on device"` during parallel HNSW index builds ([byteorbit.tech](https://byteorbit.tech/blog/pgvector-docker-compose)).
3. Pin exact image digests/tags (`1.0.0-pg18-trixie`, `cpu-1.10`) — never floating `latest`.
4. Bind TEI (`8080`) and Postgres (`5432`) strictly to an internal Docker bridge network (never `0.0.0.0` public exposure).
5. Run `lscpu | grep -E "avx2|avx512f"` during provisioning; if AVX-512 is absent and TEI `cpu-1.10` exits with `Illegal instruction`, switch immediately to AVX2 source-built TEI or `llama-server` (`Qwen3-Embedding-0.6B-GGUF:Q8_0`).
6. Keep daily `pg_dump` / `pgBackRest` backups off-box or in a separate volume; back up only Postgres — TEI weights and `rag_chunks` embeddings are reproducible!

---

## 6. Key Pitfalls, Open Verification Checks & Next Steps

1. **Golden Eval Set First (30–50 queries):** Build a small CCAR-F evaluation set mixing (a) exact identifiers (`stop_reason`, `PreToolUse`, `CLAUDE.md`, `--output-format json`), (b) heading/concept questions, (c) multi-domain scenario paraphrases. Benchmark `Qwen3-Embedding-0.6B` vs `voyageai/voyage-4-nano` vs `Snowflake/snowflake-arctic-embed-m-v2.0`, measure CPU p50/p95 on the actual VPS, and verify whether `pg_textsearch` BM25 or `ms-marco-MiniLM-L-6-v2` (top-10) meaningfully improves MRR@5.
2. **Verify `pgvector 1.0.0` executor behavior:** Check `EXPLAIN (ANALYZE, BUFFERS)` on filtered hybrid queries and confirm whether `hnsw.iterative_scan` should be `'relaxed_order'` or `'off'` for queries that add similarity thresholds.
3. **Verify `voyage-4-nano` output dimensionality** (1024 vs 512 default discrepancy between HF/Voyage docs and MongoDB docs) if tested.
4. **Verify LithosAI/Kimi prefix-caching semantics:** Confirm whether `cache_control` or automatic prefix caching applies to **Tutor** calls; preserve the static-first/dynamic-tail layout regardless.
5. **Confirm `ts-fsrs@6.0.1` FSRS-7 migration contract:** Persist `stability_fast` and immutable `concept_review_log` from Day 1 so **Learner Memory** never loses replayability.

---

## Primary Sources

- [pgvector CHANGELOG (1.0.0, Dec 8, 2026)](https://github.com/pgvector/pgvector/blob/master/CHANGELOG.md) · [PGXN vector](https://pgxn.org/dist/vector) · [pgvector README](https://github.com/pgvector/pgvector) · [pgvector-python RRF Example](https://github.com/pgvector/pgvector-python/blob/master/examples/hybrid_search/rrf.py)
- [PostgreSQL Release Lifecycle (endoflife.date)](https://endoflife.date/postgresql) · [PostgreSQL Release Notes](https://www.postgresql.org/docs/release) · [PostgreSQL `pg_trgm`](https://www.postgresql.org/docs/current/pgtrgm.html) · [PostgreSQL Text Search Parsers](https://www.postgresql.org/docs/current/textsearch-parsers.html)
- [pgvector Filtering & Iterative Scans Measured](https://pgvector.app/filtering) · [pgvector Docker Volume Mount (PG18/19)](https://selfhost.dev/blog/pgvector-docker/) · [pgvector Docker Compose Guide](https://byteorbit.tech/blog/pgvector-docker-compose) · [Supabase HNSW Docs](https://supabase.com/docs/guides/ai/vector-indexes/hnsw-indexes)
- [timescale/pgvectorscale](https://github.com/timescale/pgvectorscale) · [pgvectorscale 0.9.1 Release](https://github.com/timescale/pgvectorscale/releases/tag/0.9.1)
- [timescale/pg_textsearch Releases (v1.6.1)](https://github.com/timescale/pg_textsearch/releases) · [paradedb/paradedb Releases (v0.28.2)](https://github.com/paradedb/paradedb/releases) · [ParadeDB Hybrid Search Blog](https://www.paradedb.com/blog/hybrid-search-in-postgresql-the-missing-manual) · [Best Postgres Vector Extensions 2026](https://andrew.ooo/answers/best-postgres-vector-search-extensions-2026)
- [Qdrant Releases (v1.20.4)](https://github.com/qdrant/qdrant/releases) · [pgvector vs Qdrant (Dec 2026)](https://firstgiven.com/blog/pgvector-vs-qdrant) · [SelfHost Atlas: pgvector vs Qdrant](https://selfhostatlas.com/compare/pgvector-vs-qdrant) · [LanceDB Hybrid Search Docs](https://docs.lancedb.com/search/hybrid-search) · [sqlite-vec Releases (v0.1.9)](https://github.com/asg017/sqlite-vec/releases) · [Embedded Vector Search Guide 2026](https://www.pistack.xyz/posts/2026-10-13-embedded-vector-search-lancedb-sqlite-vec-pgvector-guide/) · [Vector DB Scale Ladder](https://gaodong.ai/en/compare/4-tools/03-vector-db-compare) · [LanceDB vs sqlite-vec (Dec 2026)](https://xerj.org/compare/lancedb-vs-sqlite-vec-2026)
- [HuggingFace Text Embeddings Inference (TEI 1.10)](https://github.com/huggingface/text-embeddings-inference) · [TEI Releases](https://github.com/huggingface/text-embeddings-inference/releases) · [Ollama `/api/embed` Docs](https://docs.ollama.com/api/embed) · [Qdrant FastEmbed](https://github.com/qdrant/fastembed) · [FastEmbed vs Sentence-Transformers CPU Test](https://resources.criodo.com/tested/fastembed-benchmark) · [Transformers.js v4 Guide](https://www.promptfoo.dev/docs/providers/transformers/) · [Embedding Model on CPU (Dec 2026)](https://voxa.host/blog/embedding-model-on-cpu)
- [Qwen3-Embedding Technical Report](https://raw.githubusercontent.com/QwenLM/Qwen3-Embedding/main/qwen3_embedding_technical_report.pdf) · [Qwen3-Embedding Blog](https://qwenlm.github.io/blog/qwen3-embedding) · [Snowflake Arctic Embed m v2.0 HF](https://huggingface.co/Snowflake/snowflake-arctic-embed-m-v2.0) · [Arctic-Embed 2.0 Paper](https://arxiv.org/html/2412.04506) · [BAAI/bge-small-en-v1.5](https://huggingface.co/BAAI/bge-small-en-v1.5) · [BAAI/bge-base-en](https://huggingface.co/BAAI/bge-base-en) · [CPU ONNX Embedding Model Eval](https://raw.githubusercontent.com/robertn702/opencode-episodic-memory/HEAD/docs/embedding-model-eval.md) · [Retrieval Benchmark (Qwen3 vs bge-m3)](https://tokenflow.dev/notes/chinese-retrieval-benchmark)
- [bge-reranker-api CPU Benchmarks](https://github.com/rahulnitb/bge-reranker-api) · [bge-reranker-v2-m3 ONNX INT8 Overlap](https://huggingface.co/a-ivanovitch/bge-reranker-v2-m3-onnx) · [zk2 ADR-0016 CPU Reranking](https://github.com/zk2/zk2-rag-platform/blob/main/docs/adr/0016-cpu-reranking.md) · [Adding a Reranker to Local RAG](http://www.bigiron.cc/guides/adding-a-reranker-to-local-rag-when-a-cross-encoder-pays-for-itself) · [Is a Cross-Encoder Reranker Worth the Latency?](https://recallrun.dev/posts/rag-reranking-when-worth-it)
- [Voyage AI Pricing](https://docs.voyageai.com/docs/pricing) · [Voyage AI Embeddings](https://docs.voyageai.com/docs/embeddings) · [Voyage 4 Release Blog](https://blog.voyageai.com/2026/01/15/voyage-4/) · [voyageai/voyage-4-nano HF](https://huggingface.co/voyageai/voyage-4-nano) · [MongoDB Voyage AI Models Overview](https://www.mongodb.com/docs/voyageai/models/) · [OpenAI Embeddings Guide](https://developers.openai.com/api/docs/guides/embeddings) · [OpenAI API Pricing](https://developers.openai.com/api/docs/pricing)
- [ts-fsrs on npm (v6.0.1)](https://www.npmjs.com/package/ts-fsrs) · [ts-fsrs Updates (FSRS-7)](https://open-spaced-repetition.github.io/ts-fsrs/updates) · [ts-fsrs Docs](https://open-spaced-repetition.github.io/ts-fsrs) · [Knowledge Tracing Survey (ACM)](https://dl.acm.org/doi/fullHtml/10.1145/3569576) · [Session-to-Session Limits of KT Models](https://www.sciencedirect.com/science/article/pii/S1560429226000776) · [BKT Empirical Evaluation](https://github.com/Ayushikamishra02/Bayesian-Knowledge-Tracing-BKT-)
- [Mem0 Self-Hosted Server README](https://github.com/mem0ai/mem0/blob/main/server/README.md) · [Mem0 pgvector Docs](https://docs.mem0.ai/components/vectordbs/dbs/pgvector) · [Zep Open Source Strategy (CE Discontinued)](https://blog.getzep.com/announcing-a-new-direction-for-zeps-open-source-strategy) · [Letta Docker Docs](https://docs.letta.com/v1-sdk/docker) · [letta-ai/letta](https://github.com/letta-ai/letta) · [letta-ai/letta-code](https://github.com/letta-ai/letta-code) · [LLM Memory Comparison (Dec 2026)](https://aiagentmemory.org/articles/llm-memory-comparison/) · [Mem0 vs Zep vs Letta Latency Benchmark](https://effloow.com/articles/mem0-zep-letta-agent-memory-latency-benchmark-2026)
- [Anthropic Prompt Caching Docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) · [Anthropic Prompt Caching Cookbook](https://platform.claude.com/cookbook/misc-prompt-caching) · [Anthropic Contextual Retrieval](https://www.anthropic.com/research/contextual-retrieval)
