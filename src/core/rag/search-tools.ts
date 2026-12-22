/**
 * Parallel live official-docs search tools (`search_official_docs`, `read_doc_page`)
 * with server-enforced official Anthropic/MCP domain allowlist, max 2 live calls per turn,
 * per-URL extract error handling, and 5-failure / 60s circuit breaker degrading cleanly
 * to local Hybrid RAG (ADR-0003 / ADR-0010).
 */

import { z } from "zod";
import { type Clock, SystemClock } from "@/core/ports/clock";
import type { DocExtractError, SearchPort } from "@/core/ports/search";
import type { TutorToolSchema } from "@/core/ports/tutor-model";
import { filterAndValidateOfficialUrls, sanitizeCitationUrl } from "./allowlist";
import { CircuitBreaker } from "./circuit-breaker";
import { buildCitationsFromWebItems, deduplicateCitations } from "./citations";
import {
  PARALLEL_BREAKER_COOLDOWN_MS,
  PARALLEL_BREAKER_THRESHOLD,
  PARALLEL_MAX_LIVE_CALLS_PER_TURN,
  PARALLEL_MAX_URLS_PER_EXTRACT,
} from "./constants";
import type { RetrievalFallbackNotice, TutorCitation } from "./types";

const SEARCH_TOOL_NAMES = new Set(["search_official_docs", "read_doc_page"]);

const SearchOfficialDocsArgsSchema = z
  .object({
    objective: z.string().trim().min(1).max(400),
    search_queries: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
  })
  .strict();

const ReadDocPageArgsSchema = z
  .object({
    urls: z.array(z.string().trim().min(1).max(1_000)).min(1).max(PARALLEL_MAX_URLS_PER_EXTRACT),
    objective: z.string().trim().min(1).max(400).optional(),
  })
  .strict();

const SEARCH_TOOL_SCHEMAS: readonly TutorToolSchema[] = [
  {
    type: "function",
    function: {
      name: "search_official_docs",
      description:
        "Search live official Anthropic, Claude Code, Agent SDK, and MCP documentation (allowlisted domains only; max 2 live search/read calls per turn). Use when current runtime behavior or recent docs may diverge from local canon.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          objective: {
            type: "string",
            minLength: 1,
            maxLength: 400,
            description: "Concise description of the documentation question.",
          },
          search_queries: {
            type: "array",
            minItems: 1,
            maxItems: 5,
            items: { type: "string", minLength: 1, maxLength: 200 },
            description: "1 to 5 short keyword queries (3–6 words each).",
          },
        },
        required: ["objective", "search_queries"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_doc_page",
      description:
        "Extract focused excerpts from up to 5 official allowlisted Anthropic, Claude Code, Agent SDK, or MCP documentation URLs (counts toward the 2 live calls/turn limit).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          urls: {
            type: "array",
            minItems: 1,
            maxItems: PARALLEL_MAX_URLS_PER_EXTRACT,
            items: { type: "string", minLength: 1, maxLength: 1_000 },
            description: "Allowlisted HTTPS official documentation URLs to read.",
          },
          objective: {
            type: "string",
            minLength: 1,
            maxLength: 400,
            description: "Optional focus objective for excerpts.",
          },
        },
        required: ["urls"],
      },
    },
  },
];

export function buildSearchToolSchemas(): TutorToolSchema[] {
  return [...SEARCH_TOOL_SCHEMAS];
}

export function isSearchToolName(name: string): boolean {
  return SEARCH_TOOL_NAMES.has(name);
}

export interface SearchToolExecutionResult {
  readonly ok: boolean;
  readonly degraded?: boolean;
  readonly errorCode?:
    | "unknown_tool"
    | "invalid_arguments"
    | "url_not_allowlisted"
    | "live_search_cap_reached"
    | "live_search_quota_exceeded"
    | "live_search_unavailable";
  readonly message?: string;
  readonly results?: readonly Record<string, unknown>[];
  readonly errors?: readonly DocExtractError[];
  readonly rejectedUrls?: readonly string[];
  readonly remainingCalls?: number;
}

export interface LiveSearchAdmissionOutcome {
  readonly allowed: true;
}

export interface LiveSearchQuotaDenial {
  readonly allowed: false;
  readonly reason?: string;
  readonly message: string;
}

export interface ParallelCallCompletedMeta {
  readonly toolName: "search_official_docs" | "read_doc_page";
  readonly resultCount?: number;
  readonly urlCount?: number;
}

export interface TurnSearchExecutorOptions {
  readonly searchPort: SearchPort;
  readonly breaker?: CircuitBreaker;
  readonly clock?: Clock;
  readonly sessionId: string;
  readonly maxCallsPerTurn?: number;
  readonly signal?: AbortSignal;
  /** Optional per-Learner daily quota / global breaker gate checked before calling upstream. */
  readonly admitLiveCall?: () => Promise<LiveSearchAdmissionOutcome | LiveSearchQuotaDenial>;
  /** Optional callback fired after a successful upstream Parallel call for spend tracking. */
  readonly onCallCompleted?: (meta: ParallelCallCompletedMeta) => Promise<void> | void;
}

const DEGRADED_FALLBACK_NOTICE: RetrievalFallbackNotice = {
  scope: "live_search",
  message: "Live official-docs search is temporarily unavailable — grounded in local Hybrid RAG.",
};

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function createTurnSearchExecutor(options: TurnSearchExecutorOptions) {
  const clock = options.clock ?? new SystemClock();
  const breaker =
    options.breaker ??
    new CircuitBreaker({
      failureThreshold: PARALLEL_BREAKER_THRESHOLD,
      cooldownMs: PARALLEL_BREAKER_COOLDOWN_MS,
      clock,
    });
  const maxCalls = options.maxCallsPerTurn ?? PARALLEL_MAX_LIVE_CALLS_PER_TURN;

  let callsUsed = 0;
  let fallbackNotice: RetrievalFallbackNotice | null = null;
  let liveCitations: TutorCitation[] = [];

  function addCitations(next: readonly TutorCitation[]): void {
    liveCitations = deduplicateCitations([...liveCitations, ...next]);
  }

  function parseArgs(
    rawArguments: string,
  ): { ok: true; data: unknown } | { ok: false; message: string } {
    try {
      return { ok: true, data: JSON.parse(rawArguments) };
    } catch {
      return { ok: false, message: "Invalid JSON arguments for documentation search tool." };
    }
  }

  return {
    getCallsUsed(): number {
      return callsUsed;
    },

    getLiveCitations(): readonly TutorCitation[] {
      return liveCitations;
    },

    getFallbackNotice(): RetrievalFallbackNotice | null {
      return fallbackNotice;
    },

    async execute(toolName: string, rawArguments: string): Promise<SearchToolExecutionResult> {
      if (!isSearchToolName(toolName)) {
        return {
          ok: false,
          errorCode: "unknown_tool",
          message: `Unknown live docs tool "${toolName}".`,
        };
      }

      const parsedRaw = parseArgs(rawArguments);
      if (!parsedRaw.ok) {
        return { ok: false, errorCode: "invalid_arguments", message: parsedRaw.message };
      }

      if (callsUsed >= maxCalls) {
        return {
          ok: false,
          errorCode: "live_search_cap_reached",
          message: `Live documentation search limit (${maxCalls} calls per turn) reached. Answer using local Hybrid RAG and results already retrieved.`,
          remainingCalls: 0,
        };
      }

      if (toolName === "search_official_docs") {
        const parsed = SearchOfficialDocsArgsSchema.safeParse(parsedRaw.data);
        if (!parsed.success) {
          return {
            ok: false,
            errorCode: "invalid_arguments",
            message: `Invalid search_official_docs arguments: ${parsed.error.message}`,
          };
        }

        if (!breaker.canAttempt()) {
          fallbackNotice = DEGRADED_FALLBACK_NOTICE;
          return {
            ok: false,
            degraded: true,
            errorCode: "live_search_unavailable",
            message:
              "Live official-docs search is temporarily paused (circuit breaker open). Answer using local Hybrid RAG and clearly note that live verification was unavailable.",
          };
        }

        if (options.admitLiveCall) {
          const admission = await options.admitLiveCall();
          if (!admission.allowed) {
            fallbackNotice = {
              scope: "live_search",
              message: admission.message,
            };
            return {
              ok: false,
              degraded: true,
              errorCode: "live_search_quota_exceeded",
              message: admission.message,
              remainingCalls: 0,
            };
          }
        }

        callsUsed += 1;
        breaker.beginHalfOpenProbeIfNeeded();

        try {
          const response = await options.searchPort.searchOfficialDocs({
            objective: parsed.data.objective,
            searchQueries: parsed.data.search_queries,
            sessionId: options.sessionId,
            signal: options.signal,
          });
          breaker.recordSuccess();
          try {
            await options.onCallCompleted?.({
              toolName: "search_official_docs",
              resultCount: response.results.length,
            });
          } catch {
            // Spend bookkeeping never breaks a completed live search result.
          }

          const safeResults = response.results
            .map((item) => {
              const safeUrl = sanitizeCitationUrl(item.url);
              if (!safeUrl) return null;
              return {
                url: safeUrl,
                title: item.title,
                excerpts: item.excerpts.slice(0, 4).map((e) => e.slice(0, 1_500)),
                publishDate: item.publishDate ?? null,
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          addCitations(
            buildCitationsFromWebItems(
              safeResults.map((r) => ({
                url: r.url,
                title: r.title,
                publishDate: r.publishDate,
              })),
              formatUtcDate(clock.now()),
            ),
          );

          return {
            ok: true,
            results: safeResults,
            remainingCalls: Math.max(0, maxCalls - callsUsed),
          };
        } catch {
          breaker.recordFailure();
          fallbackNotice = DEGRADED_FALLBACK_NOTICE;
          return {
            ok: false,
            degraded: true,
            errorCode: "live_search_unavailable",
            message:
              "Live official-docs search failed. Continue answering using local Hybrid RAG and note that live web search was temporarily unavailable.",
            remainingCalls: Math.max(0, maxCalls - callsUsed),
          };
        }
      }

      // read_doc_page
      const parsed = ReadDocPageArgsSchema.safeParse(parsedRaw.data);
      if (!parsed.success) {
        return {
          ok: false,
          errorCode: "invalid_arguments",
          message: `Invalid read_doc_page arguments: ${parsed.error.message}`,
        };
      }

      // Server-side allowlist enforcement BEFORE touching upstream SearchPort or breaker.
      const { allowed, rejected } = filterAndValidateOfficialUrls(parsed.data.urls);
      if (allowed.length === 0) {
        return {
          ok: false,
          errorCode: "url_not_allowlisted",
          message:
            "None of the requested URLs are on the official Anthropic/MCP allowlist. Only allowlisted HTTPS docs may be read.",
          rejectedUrls: rejected,
          remainingCalls: Math.max(0, maxCalls - callsUsed),
        };
      }

      if (!breaker.canAttempt()) {
        fallbackNotice = DEGRADED_FALLBACK_NOTICE;
        return {
          ok: false,
          degraded: true,
          errorCode: "live_search_unavailable",
          message:
            "Live official-docs reading is temporarily paused (circuit breaker open). Answer using local Hybrid RAG.",
          rejectedUrls: rejected.length > 0 ? rejected : undefined,
        };
      }

      if (options.admitLiveCall) {
        const admission = await options.admitLiveCall();
        if (!admission.allowed) {
          fallbackNotice = {
            scope: "live_search",
            message: admission.message,
          };
          return {
            ok: false,
            degraded: true,
            errorCode: "live_search_quota_exceeded",
            message: admission.message,
            rejectedUrls: rejected.length > 0 ? rejected : undefined,
            remainingCalls: 0,
          };
        }
      }

      callsUsed += 1;
      breaker.beginHalfOpenProbeIfNeeded();

      try {
        const response = await options.searchPort.readDocPages({
          urls: allowed,
          objective: parsed.data.objective,
          sessionId: options.sessionId,
          signal: options.signal,
        });
        // Per-URL extract errors are valid API responses, not upstream outages.
        breaker.recordSuccess();
        try {
          await options.onCallCompleted?.({
            toolName: "read_doc_page",
            urlCount: allowed.length,
          });
        } catch {
          // Spend bookkeeping never breaks a completed doc extract result.
        }

        const safeResults = response.results
          .map((item) => {
            const safeUrl = sanitizeCitationUrl(item.url);
            if (!safeUrl) return null;
            return {
              url: safeUrl,
              title: item.title ?? safeUrl,
              excerpts: (item.excerpts ?? []).slice(0, 6).map((e) => e.slice(0, 2_000)),
              ...(item.fullContent ? { fullContent: item.fullContent.slice(0, 3_000) } : {}),
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        addCitations(
          buildCitationsFromWebItems(
            safeResults.map((r) => ({ url: r.url, title: r.title })),
            formatUtcDate(clock.now()),
          ),
        );

        return {
          ok: true,
          results: safeResults,
          errors: response.errors,
          ...(rejected.length > 0 ? { rejectedUrls: rejected } : {}),
          remainingCalls: Math.max(0, maxCalls - callsUsed),
        };
      } catch {
        breaker.recordFailure();
        fallbackNotice = DEGRADED_FALLBACK_NOTICE;
        return {
          ok: false,
          degraded: true,
          errorCode: "live_search_unavailable",
          message:
            "Live official-docs page extraction failed. Answer using local Hybrid RAG and note that live verification was temporarily unavailable.",
          ...(rejected.length > 0 ? { rejectedUrls: rejected } : {}),
          remainingCalls: Math.max(0, maxCalls - callsUsed),
        };
      }
    },
  };
}
