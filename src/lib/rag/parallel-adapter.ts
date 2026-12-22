import "server-only";

import { AsyncLocalStorage } from "node:async_hooks";
import Parallel from "parallel-web";
import type { AiCallPurpose, AiCallTelemetryRecordInput } from "@/core/observability/types";
import type {
  DocExtractError,
  DocExtractInput,
  DocExtractResult,
  DocSearchInput,
  DocSearchResult,
  SearchPort,
} from "@/core/ports/search";
import {
  computeParallelExtractCostMicroUsd,
  computeParallelSearchCostMicroUsd,
} from "@/core/quotas/config";
import {
  filterAndValidateOfficialUrls,
  PARALLEL_INCLUDE_DOMAINS,
  sanitizeCitationUrl,
} from "@/core/rag/allowlist";
import {
  PARALLEL_EXTRACT_TIMEOUT_MS,
  PARALLEL_MAX_CHARS_TOTAL,
  PARALLEL_MAX_RETRIES,
  PARALLEL_MAX_SEARCH_RESULTS,
  PARALLEL_SEARCH_TIMEOUT_MS,
} from "@/core/rag/constants";

export interface ParallelSearchAdapterOptions {
  readonly apiKey: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly searchTimeoutMs?: number;
  readonly extractTimeoutMs?: number;
  readonly maxRetries?: number;
  /** Invoked once per individual HTTP attempt (including SDK retries and failures). */
  readonly onCallComplete?: (event: AiCallTelemetryRecordInput) => void | Promise<void>;
  /** Injectable fetch for unit/contract testing without global monkey-patching. */
  readonly fetch?: typeof globalThis.fetch;
}

const PARALLEL_MODEL_LABEL = "parallel-v1-fast";

interface ParallelAttemptContext {
  readonly purpose: Extract<AiCallPurpose, "parallel_search" | "parallel_extract">;
  readonly urlCount?: number;
  attempt: number;
}

function classifyParallelError(status: number | null, error: unknown): string {
  if (status === 401) return "unauthorized";
  if (status === 402) return "insufficient_quota";
  if (status === 429) return "rate_limit";
  if (status !== null && status >= 500) return "upstream_server_error";
  if (status !== null && status >= 400) return "bad_request";
  if (error instanceof Error && error.name === "AbortError") return "aborted";
  return "connection_error";
}

/**
 * Parallel Web v1 adapter (`parallel-web@1.10.0`).
 * - Always calls `/v1/search` and `/v1/extract` with `mode: "fast"`.
 * - Nests `max_results`, `source_policy`, and `excerpt_settings` inside `advanced_settings`
 *   (avoiding v1beta HTTP 422 contract mismatches).
 * - Enforces single retry and timeout, plus defense-in-depth domain allowlist filtering on
 *   both request URLs and returned URLs / `final_url` redirects.
 */
export function createParallelSearchAdapter(options: ParallelSearchAdapterOptions): SearchPort {
  const searchTimeoutMs =
    options.searchTimeoutMs ?? options.timeoutMs ?? PARALLEL_SEARCH_TIMEOUT_MS;
  const extractTimeoutMs =
    options.extractTimeoutMs ?? options.timeoutMs ?? PARALLEL_EXTRACT_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? PARALLEL_MAX_RETRIES;
  const baseFetch = options.fetch ?? globalThis.fetch;
  const attemptStorage = new AsyncLocalStorage<ParallelAttemptContext>();

  const emitTelemetry = async (event: AiCallTelemetryRecordInput): Promise<void> => {
    if (!options.onCallComplete) return;
    try {
      await options.onCallComplete(event);
    } catch {
      // Telemetry failures never interrupt or alter live search calls.
    }
  };

  const instrumentedFetch: typeof globalThis.fetch = async (input, init) => {
    const ctx = attemptStorage.getStore();
    const attemptNumber = ctx ? ++ctx.attempt : 1;
    const urlStr =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const purpose: Extract<AiCallPurpose, "parallel_search" | "parallel_extract"> =
      ctx?.purpose ?? (urlStr.includes("/v1/extract") ? "parallel_extract" : "parallel_search");
    const startedAt = performance.now();

    try {
      const response = await baseFetch(input, init);
      const elapsedMs = Math.max(0, Math.round(performance.now() - startedAt));
      let costMicroUsd = 0n;
      if (response.ok) {
        if (purpose === "parallel_extract") {
          costMicroUsd = computeParallelExtractCostMicroUsd(ctx?.urlCount ?? 1);
        } else {
          const resultCount = await response
            .clone()
            .json()
            .then((body: unknown) => {
              const results =
                body && typeof body === "object" && "results" in body
                  ? (body as { results?: unknown }).results
                  : undefined;
              return Array.isArray(results) ? results.length : 0;
            })
            .catch(() => 0);
          costMicroUsd = computeParallelSearchCostMicroUsd(resultCount);
        }
      }
      await emitTelemetry({
        provider: "parallel",
        purpose,
        model: PARALLEL_MODEL_LABEL,
        turnIndex: null,
        attemptNumber,
        outcome: response.ok ? "ok" : "error",
        httpStatus: response.status,
        errorClass: response.ok ? null : classifyParallelError(response.status, null),
        promptTokens: 0,
        cachedTokens: 0,
        completionTokens: 0,
        reasoningTokens: 0,
        costMicroUsd,
        ttfbMs: elapsedMs,
        ttltMs: elapsedMs,
        occurredAt: new Date(),
      });
      return response;
    } catch (error) {
      const elapsedMs = Math.max(0, Math.round(performance.now() - startedAt));
      const isAbort =
        init?.signal?.aborted === true || (error instanceof Error && error.name === "AbortError");
      await emitTelemetry({
        provider: "parallel",
        purpose,
        model: PARALLEL_MODEL_LABEL,
        turnIndex: null,
        attemptNumber,
        outcome: isAbort ? "aborted" : "error",
        httpStatus: null,
        errorClass: isAbort ? "aborted" : classifyParallelError(null, error),
        promptTokens: 0,
        cachedTokens: 0,
        completionTokens: 0,
        reasoningTokens: 0,
        costMicroUsd: 0n,
        ttfbMs: null,
        ttltMs: elapsedMs,
        occurredAt: new Date(),
      });
      throw error;
    }
  };

  const client = new Parallel({
    apiKey: options.apiKey,
    ...(options.baseUrl ? { baseURL: options.baseUrl } : {}),
    timeout: extractTimeoutMs,
    maxRetries,
    fetch: options.onCallComplete || options.fetch ? instrumentedFetch : undefined,
  });

  return {
    async searchOfficialDocs(input: DocSearchInput): Promise<DocSearchResult> {
      const startedAt = Date.now();
      const queries = input.searchQueries
        .map((q) => q.trim().slice(0, 200))
        .filter(Boolean)
        .slice(0, 5);
      if (queries.length === 0) {
        return { results: [], httpStatus: 200, latencyMs: 0 };
      }

      const response = await attemptStorage.run({ purpose: "parallel_search", attempt: 0 }, () =>
        client.search(
          {
            objective: input.objective,
            search_queries: queries,
            mode: "fast",
            session_id: input.sessionId,
            max_chars_total: PARALLEL_MAX_CHARS_TOTAL,
            advanced_settings: {
              max_results: PARALLEL_MAX_SEARCH_RESULTS,
              source_policy: {
                include_domains: [...PARALLEL_INCLUDE_DOMAINS],
              },
            },
          },
          {
            signal: input.signal,
            timeout: searchTimeoutMs,
            maxRetries,
          },
        ),
      );

      const safeResults = response.results
        .map((item) => {
          const safeUrl = sanitizeCitationUrl(item.url);
          if (!safeUrl) return null;
          return {
            url: safeUrl,
            title: item.title ?? safeUrl,
            excerpts: Array.isArray(item.excerpts) ? item.excerpts : [],
            publishDate: item.publish_date ?? null,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      return {
        results: safeResults,
        httpStatus: 200,
        latencyMs: Date.now() - startedAt,
      };
    },

    async readDocPages(input: DocExtractInput): Promise<DocExtractResult> {
      const startedAt = Date.now();
      const { allowed, rejected } = filterAndValidateOfficialUrls(input.urls);
      const rejectedErrors: DocExtractError[] = rejected.map((url) => ({
        url,
        errorType: "domain_not_allowlisted",
        message: "URL is outside the official Anthropic/MCP allowlist.",
      }));

      if (allowed.length === 0) {
        return {
          results: [],
          errors: rejectedErrors,
          httpStatus: 200,
          latencyMs: Date.now() - startedAt,
        };
      }

      const response = await attemptStorage.run(
        { purpose: "parallel_extract", urlCount: allowed.length, attempt: 0 },
        () =>
          client.extract(
            {
              urls: allowed,
              ...(input.objective ? { objective: input.objective } : {}),
              mode: "fast",
              session_id: input.sessionId,
              max_chars_total: PARALLEL_MAX_CHARS_TOTAL,
              advanced_settings: {
                excerpt_settings: { max_chars_per_result: 4_000 },
                full_content: false,
              },
            },
            {
              signal: input.signal,
              timeout: extractTimeoutMs,
              maxRetries,
            },
          ),
      );

      const upstreamErrors: DocExtractError[] = response.errors.map((err) => ({
        url: err.url,
        errorType: err.error_type,
        message: err.content ?? (err.http_status_code ? `HTTP ${err.http_status_code}` : undefined),
      }));

      const safeResults = [];
      for (const item of response.results) {
        const effectiveUrl = item.final_url ?? item.url;
        const safeUrl = sanitizeCitationUrl(effectiveUrl);
        if (!safeUrl) {
          upstreamErrors.push({
            url: item.url,
            errorType: "domain_not_allowlisted",
            message: "Extracted page redirected outside the official Anthropic/MCP allowlist.",
          });
          continue;
        }
        safeResults.push({
          url: safeUrl,
          title: item.title ?? safeUrl,
          excerpts: Array.isArray(item.excerpts) ? item.excerpts : [],
          fullContent: item.full_content ?? null,
        });
      }

      return {
        results: safeResults,
        errors: [...rejectedErrors, ...upstreamErrors],
        httpStatus: 200,
        latencyMs: Date.now() - startedAt,
      };
    },
  };
}
