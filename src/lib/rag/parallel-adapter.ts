import "server-only";

import Parallel from "parallel-web";
import type {
  DocExtractError,
  DocExtractInput,
  DocExtractResult,
  DocSearchInput,
  DocSearchResult,
  SearchPort,
} from "@/core/ports/search";
import {
  filterAndValidateOfficialUrls,
  PARALLEL_INCLUDE_DOMAINS,
  sanitizeCitationUrl,
} from "@/core/rag/allowlist";
import {
  PARALLEL_MAX_CHARS_TOTAL,
  PARALLEL_MAX_RETRIES,
  PARALLEL_MAX_SEARCH_RESULTS,
  PARALLEL_TIMEOUT_MS,
} from "@/core/rag/constants";

export interface ParallelSearchAdapterOptions {
  readonly apiKey: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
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
  const timeoutMs = options.timeoutMs ?? PARALLEL_TIMEOUT_MS;
  const maxRetries = options.maxRetries ?? PARALLEL_MAX_RETRIES;

  const client = new Parallel({
    apiKey: options.apiKey,
    ...(options.baseUrl ? { baseURL: options.baseUrl } : {}),
    timeout: timeoutMs,
    maxRetries,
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

      const response = await client.search(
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
          timeout: timeoutMs,
          maxRetries,
        },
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

      const response = await client.extract(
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
          timeout: timeoutMs,
          maxRetries,
        },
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
