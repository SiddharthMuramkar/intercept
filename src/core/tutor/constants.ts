/**
 * Locked constants for the Persistent AI Tutor & LithosAI Kimi K3.1 Pro wire contract.
 * Derived from ADR-0001, ADR-0004, ADR-0007, and ADR-0010.
 */

export const LITHOSAI_BASE_URL = "https://api.lithosai.cloud/v1" as const;

/** Case-sensitive exact model ID; wrong casing returns HTTP 404 model_not_found. */
export const LITHOSAI_TUTOR_MODEL = "moonshotai/Kimi-K3.1-Pro-ultra" as const;

/** Constant within every Tutor Session to preserve LithosAI implicit prefix caching. */
export const LITHOSAI_REASONING_EFFORT = "max" as const;

/** Minimum and default shared output budget (reasoning_content + content combined). */
export const LITHOSAI_MIN_MAX_COMPLETION_TOKENS = 16_384 as const;
export const LITHOSAI_DEFAULT_MAX_COMPLETION_TOKENS = 32_768 as const;

/** Pre-first-chunk retry bounds (ADR-0007 / ADR-0010). */
export const LITHOSAI_MAX_PRE_FIRST_CHUNK_RETRIES = 2 as const;
export const LITHOSAI_RETRY_INITIAL_BACKOFF_MS = 500 as const;
export const LITHOSAI_RETRY_WAIT_CAP_MS = 8_000 as const;
export const LITHOSAI_MAX_RETRY_AFTER_MS = 60_000 as const;
export const LITHOSAI_TTFB_TIMEOUT_MS = 30_000 as const;
export const LITHOSAI_REQUEST_TIMEOUT_MS = 180_000 as const;

/** Tutor Session auto-compaction & rollover thresholds (ADR-0004). */
export const TUTOR_ROLLOVER_PROMPT_TOKENS = 120_000 as const;
export const TUTOR_ROLLOVER_LEARNER_TURNS = 20 as const;

/** Max multi-step tool loop iterations per Learner turn. */
export const TUTOR_MAX_TOOL_LOOP_STEPS = 5 as const;

/** Inactivity window after which persisted reasoning_content may be pruned. */
export const TUTOR_REASONING_TTL_MS = 24 * 60 * 60 * 1_000;

/**
 * Unit pricing rates for moonshotai/Kimi-K3.1-Pro-ultra in micro-USD per token:
 * - Uncached input: $6.00 / 1M  = 6.0 micro-USD / token
 * - Cached input:   $0.30 / 1M  = 0.3 micro-USD / token (zero cache-write fee)
 * - Output:         $30.00 / 1M = 30.0 micro-USD / token (reasoning_tokens included)
 */
export const LITHOSAI_PRICING_MICRO_USD_PER_TOKEN = {
  uncachedPrompt: 6,
  cachedPrompt: 0.3,
  completion: 30,
} as const;

/**
 * Parameters that MUST NEVER be sent to LithosAI `/v1/chat/completions` because they
 * return 400 (unknown_parameter / unsupported_parameter / unsupported_n), truncate
 * reasoning_content (`stop`), or break implicit prefix caching.
 */
export const LITHOSAI_FORBIDDEN_PARAMS = [
  "temperature",
  "top_p",
  "top_k",
  "presence_penalty",
  "frequency_penalty",
  "thinking",
  "stop",
  "n",
  "logprobs",
  "top_logprobs",
  "logit_bias",
  "promptCacheKey",
  "prompt_cache_options",
  "cache_control",
  "chat_template_kwargs",
  "client_metadata",
] as const;

/**
 * Exact micro-USD cost calculation for LithosAI Kimi K3.1 Pro.
 * `reasoning_tokens` is already included inside `completionTokens` — never double-count it.
 */
export function computeLithosAiCostMicroUsd(usage: {
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
}): bigint {
  const safePrompt = Math.max(0, usage.promptTokens);
  const safeCached = Math.min(safePrompt, Math.max(0, usage.cachedTokens));
  const safeCompletion = Math.max(0, usage.completionTokens);
  const uncachedPrompt = safePrompt - safeCached;

  return BigInt(
    Math.round(
      uncachedPrompt * LITHOSAI_PRICING_MICRO_USD_PER_TOKEN.uncachedPrompt +
        safeCached * LITHOSAI_PRICING_MICRO_USD_PER_TOKEN.cachedPrompt +
        safeCompletion * LITHOSAI_PRICING_MICRO_USD_PER_TOKEN.completion,
    ),
  );
}
