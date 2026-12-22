import "server-only";

import type { EmbeddingKind, EmbeddingPort, EmbedTextsResult } from "@/core/ports/embedding";
import type { CircuitBreaker } from "@/core/rag/circuit-breaker";
import {
  QWEN3_QUERY_INSTRUCTION,
  RAG_EMBEDDING_DIM,
  RAG_EMBEDDING_MODEL,
  TEI_LIVE_TIMEOUT_MS,
} from "@/core/rag/constants";

export interface TeiEmbeddingAdapterOptions {
  readonly baseUrl: string;
  readonly model?: string;
  readonly expectedDim?: number;
  readonly defaultTimeoutMs?: number;
}

function combineSignals(
  external: AbortSignal | undefined,
  timeoutMs: number,
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`TEI request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(external?.reason ?? new Error("TEI request aborted by caller"));
  };
  if (external) {
    if (external.aborted) {
      onExternalAbort();
    } else {
      external.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onExternalAbort);
    },
  };
}

function formatInputText(text: string, kind: EmbeddingKind): string {
  return kind === "query" ? `${QWEN3_QUERY_INSTRUCTION}${text}` : text;
}

function validateVectors(raw: unknown, expectedCount: number, expectedDim: number): number[][] {
  if (!Array.isArray(raw) || raw.length !== expectedCount) {
    throw new Error(`TEI /embed returned invalid batch shape (expected ${expectedCount} vectors)`);
  }
  const out: number[][] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const row = raw[i];
    if (!Array.isArray(row) || row.length !== expectedDim) {
      throw new Error(
        `TEI /embed vector[${i}] expected ${expectedDim} dimensions, got ${Array.isArray(row) ? row.length : typeof row}`,
      );
    }
    const vec = new Array<number>(expectedDim);
    for (let j = 0; j < expectedDim; j += 1) {
      const value = row[j];
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new Error(`TEI /embed vector[${i}][${j}] is not a finite number`);
      }
      vec[j] = value;
    }
    out.push(vec);
  }
  return out;
}

/**
 * Local HuggingFace TEI client (`Qwen/Qwen3-Embedding-0.6B`, 1024-dim).
 * Live-turn SLA: 500 ms timeout, strictly 0 retries (ADR-0003 / ADR-0010).
 */
export function createTeiEmbeddingAdapter(options: TeiEmbeddingAdapterOptions): EmbeddingPort {
  const baseUrl = options.baseUrl.replace(/\/+$/, "");
  const model = options.model?.trim() || RAG_EMBEDDING_MODEL;
  const expectedDim = options.expectedDim ?? RAG_EMBEDDING_DIM;
  const defaultTimeoutMs = options.defaultTimeoutMs ?? TEI_LIVE_TIMEOUT_MS;

  return {
    async embedTexts(
      texts: string[],
      kind: EmbeddingKind,
      callOptions?: { timeoutMs?: number; signal?: AbortSignal },
    ): Promise<EmbedTextsResult> {
      const startedAt = Date.now();
      if (texts.length === 0) {
        return { vectors: [], model, latencyMs: 0 };
      }

      const timeoutMs = callOptions?.timeoutMs ?? defaultTimeoutMs;
      const { signal, cleanup } = combineSignals(callOptions?.signal, timeoutMs);
      try {
        const res = await fetch(`${baseUrl}/embed`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            inputs: texts.map((t) => formatInputText(t, kind)),
            normalize: true,
            truncate: true,
          }),
          signal,
        });
        if (!res.ok) {
          throw new Error(`TEI /embed returned HTTP ${res.status}`);
        }
        const json: unknown = await res.json();
        const vectors = validateVectors(json, texts.length, expectedDim);
        return { vectors, model, latencyMs: Date.now() - startedAt };
      } finally {
        cleanup();
      }
    },

    async checkHealth(timeoutMs = 1_500): Promise<{ healthy: boolean; latencyMs: number }> {
      const startedAt = Date.now();
      const { signal, cleanup } = combineSignals(undefined, timeoutMs);
      try {
        const res = await fetch(`${baseUrl}/health`, { method: "GET", signal });
        return { healthy: res.ok, latencyMs: Date.now() - startedAt };
      } catch {
        return { healthy: false, latencyMs: Date.now() - startedAt };
      } finally {
        cleanup();
      }
    },
  };
}

export type TeiQueryEmbedOutcome =
  | { readonly vector: number[]; readonly degraded: false; readonly reason: null }
  | { readonly vector: null; readonly degraded: true; readonly reason: string };

/**
 * Live-turn wrapper enforcing 500 ms timeout, 0 retries, and 3-failure / 30s bypass breaker.
 * Never throws: degrades seamlessly so PostgreSQL lexical-only retrieval takes over.
 */
export async function embedQueryWithBreaker(
  embeddingPort: EmbeddingPort,
  breaker: CircuitBreaker,
  query: string,
  options?: { readonly timeoutMs?: number; readonly signal?: AbortSignal },
): Promise<TeiQueryEmbedOutcome> {
  if (!breaker.canAttempt()) {
    return { vector: null, degraded: true, reason: "tei_breaker_open" };
  }

  breaker.beginHalfOpenProbeIfNeeded();
  try {
    const result = await embeddingPort.embedTexts([query], "query", {
      timeoutMs: options?.timeoutMs ?? TEI_LIVE_TIMEOUT_MS,
      signal: options?.signal,
    });
    const first = result.vectors[0];
    if (!first) {
      breaker.recordFailure();
      return { vector: null, degraded: true, reason: "tei_empty_vector" };
    }
    breaker.recordSuccess();
    return { vector: first, degraded: false, reason: null };
  } catch (error) {
    breaker.recordFailure();
    return {
      vector: null,
      degraded: true,
      reason: error instanceof Error ? error.message : "tei_error",
    };
  }
}
