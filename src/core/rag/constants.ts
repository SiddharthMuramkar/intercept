/**
 * Locked constants for self-hosted Hybrid RAG (PG18 + pgvector 1.0.0 + local TEI)
 * and Parallel live official-docs search (ADR-0003 / ADR-0010).
 */

export const RAG_EMBEDDING_MODEL = "Qwen/Qwen3-Embedding-0.6B" as const;
export const RAG_EMBEDDING_DIM = 1024 as const;
export const RAG_RRF_K = 60 as const;
export const RAG_CANDIDATE_LIMIT = 30 as const;
export const RAG_DEFAULT_TOP_K = 5 as const;
export const RAG_MAX_TAIL_CHARS = 6_000 as const;

/** Local TEI live-turn SLA & bypass circuit breaker (ADR-0003 / ADR-0010). */
export const TEI_LIVE_TIMEOUT_MS = 500 as const;
export const TEI_LIVE_RETRIES = 0 as const;
export const TEI_INGEST_TIMEOUT_MS = 30_000 as const;
export const TEI_BREAKER_THRESHOLD = 3 as const;
export const TEI_BREAKER_COOLDOWN_MS = 30_000 as const;

/** Parallel live official-docs search limits & circuit breaker (ADR-0003 / ADR-0010). */
export const PARALLEL_SEARCH_TIMEOUT_MS = 6_000 as const;
export const PARALLEL_EXTRACT_TIMEOUT_MS = 8_000 as const;
export const PARALLEL_MAX_RETRIES = 1 as const;
export const PARALLEL_BREAKER_THRESHOLD = 5 as const;
export const PARALLEL_BREAKER_COOLDOWN_MS = 60_000 as const;
export const PARALLEL_MAX_LIVE_CALLS_PER_TURN = 2 as const;
export const PARALLEL_MAX_SEARCH_RESULTS = 5 as const;
export const PARALLEL_MAX_CHARS_TOTAL = 8_000 as const;
export const PARALLEL_MAX_URLS_PER_EXTRACT = 5 as const;

/** Qwen3-Embedding-0.6B asymmetric retrieval instruction prefix for queries. */
export const QWEN3_QUERY_INSTRUCTION =
  "Instruct: Given a technical question about Claude, Anthropic APIs, Claude Code, MCP, or CCAR-F architecture, retrieve the most relevant documentation passage.\nQuery: " as const;
