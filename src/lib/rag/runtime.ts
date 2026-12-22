import "server-only";

import { SystemClock } from "@/core/ports/clock";
import type { SearchPort } from "@/core/ports/search";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import {
  PARALLEL_BREAKER_COOLDOWN_MS,
  PARALLEL_BREAKER_THRESHOLD,
  RAG_DEFAULT_TOP_K,
  RAG_EMBEDDING_MODEL,
  TEI_BREAKER_COOLDOWN_MS,
  TEI_BREAKER_THRESHOLD,
  TEI_LIVE_TIMEOUT_MS,
} from "@/core/rag/constants";
import type { RagRetrieverPort, RetrievalFallbackNotice } from "@/core/rag/types";
import type { AppDb } from "@/db/client";
import { searchRagChunksHybrid } from "@/db/repositories/rag";
import { createParallelSearchAdapter } from "./parallel-adapter";
import { createTeiEmbeddingAdapter, embedQueryWithBreaker } from "./tei-adapter";

const sharedClock = new SystemClock();

const sharedTeiBreaker = new CircuitBreaker({
  failureThreshold: TEI_BREAKER_THRESHOLD,
  cooldownMs: TEI_BREAKER_COOLDOWN_MS,
  clock: sharedClock,
});

const sharedParallelBreaker = new CircuitBreaker({
  failureThreshold: PARALLEL_BREAKER_THRESHOLD,
  cooldownMs: PARALLEL_BREAKER_COOLDOWN_MS,
  clock: sharedClock,
});

const EMBEDDINGS_FALLBACK_NOTICE: RetrievalFallbackNotice = {
  scope: "embeddings",
  message: "Local semantic search unavailable — using keyword & code-identifier retrieval.",
};

export function getSharedParallelBreaker(): CircuitBreaker {
  return sharedParallelBreaker;
}

export function getSharedTeiBreaker(): CircuitBreaker {
  return sharedTeiBreaker;
}

/**
 * Runtime-only TEI adapter factory (reads env dynamically on every call so zero URLs
 * are ever baked into Docker images at build time).
 */
export function getRuntimeTeiEmbeddingAdapter() {
  const baseUrl = process.env.TEI_URL?.trim() ?? "";
  if (!baseUrl) {
    return null;
  }
  const model = process.env.TEI_MODEL_ID?.trim() || RAG_EMBEDDING_MODEL;
  return createTeiEmbeddingAdapter({
    baseUrl,
    model,
    defaultTimeoutMs: TEI_LIVE_TIMEOUT_MS,
  });
}

/**
 * Runtime-only Parallel Search adapter factory (reads env dynamically on every call).
 * Returns `null` when `PARALLEL_API_KEY` is unconfigured so Tutor continues with local Hybrid RAG.
 */
export function getRuntimeParallelSearchAdapter(): SearchPort | null {
  const apiKey = process.env.PARALLEL_API_KEY?.trim() ?? "";
  if (!apiKey) {
    return null;
  }
  const baseUrl = process.env.PARALLEL_BASE_URL?.trim() || undefined;
  return createParallelSearchAdapter({ apiKey, baseUrl });
}

export function createRuntimeRagRetriever(db: AppDb): RagRetrieverPort {
  return {
    async retrieve(query, options) {
      const tei = getRuntimeTeiEmbeddingAdapter();
      let queryVector: number[] | null = null;
      let degradedEmbeddings = false;

      if (tei) {
        const outcome = await embedQueryWithBreaker(tei, sharedTeiBreaker, query, {
          timeoutMs: TEI_LIVE_TIMEOUT_MS,
          signal: options?.signal,
        });
        queryVector = outcome.vector;
        degradedEmbeddings = outcome.degraded;
      } else {
        degradedEmbeddings = true;
      }

      const result = await searchRagChunksHybrid(db, {
        query,
        queryVector,
        examDomain: options?.examDomain ?? null,
        limit: options?.limit ?? RAG_DEFAULT_TOP_K,
      });

      return {
        ...result,
        fallbackNotice: degradedEmbeddings ? EMBEDDINGS_FALLBACK_NOTICE : null,
      };
    },
  };
}
