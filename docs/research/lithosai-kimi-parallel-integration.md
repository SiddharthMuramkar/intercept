# LithosAI Kimi K3.1 Pro (Max Effort) & Parallel Search API Integration

> Research dossier for [SiddharthMuramkar/intercept#6](https://github.com/SiddharthMuramkar/intercept/issues/6) · Verified against primary sources on **2026-12-21** · Blocks **#12** (Tutor pedagogy, Hybrid RAG, Learner Memory, live search policy) and **#13** (full-stack framework, data architecture, WorkOS auth, single-VPS ops).

## Executive Summary

1. **Exact model ID & endpoint:** Use `POST https://api.lithosai.cloud/v1/chat/completions` with case-sensitive model ID **`moonshotai/Kimi-K3.1-Pro-ultra`** ([LithosAI Agent Integrations](https://docs.lithosai.com/agent-integrations), [LithosAI OpenAPI](https://docs.lithosai.com/openapi.yaml), [models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788)). Verify available IDs and limits dynamically via `GET /v1/models` because LithosAI does not yet publish a standalone Kimi model doc page in its [`llms.txt`](https://docs.lithosai.com/llms.txt).
2. **Pricing & caching:** LithosAI Ultra serves Kimi K3.1 Pro (2.8T total / 104B active MoE, 1M context, 250–1,000 tok/s/user) at **`$6.00` input / `$0.30` cached input / `$30.00` output per 1M tokens** with implicit prompt caching and **no separate cache-write fee** ([LithosAI Pricing](https://www.lithosai.com/pricing), [LithosAI Billing](https://docs.lithosai.com/billing), [Kimi K3.1 Pro Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)). That is 3× Moonshot direct standard token rates (`$2/$0.20/$10`), trading higher token price for Ultra speed and zero cache-write billing ([Kimi Pricing](https://platform.kimi.ai/docs/pricing/chat)).
3. **Preserved Thinking is mandatory:** Kimi K3.1 Pro requires passing the **complete assistant message** — including `reasoning_content` and `tool_calls` — back in `messages[]` on every multi-turn reply and tool-call loop ([Kimi Thinking Models](https://platform.kimi.ai/docs/guide/use-thinking-models), [HF Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)). Historical `reasoning_content` consumes context space and is billed as input/cached input on subsequent turns.
4. **SDK recommendation — thin wrapper over `openai@7.80.0` (NOT `.stream()`):** Prefer a thin typed wrapper around `openai@7.80.0` using **`client.chat.completions.create({ stream: true })`** plus a custom SSE bridge to the browser. It gives exact control over `reasoning_content`, zero risk of unknown fields (`400 unknown_parameter`), and native LithosAI retry-header compliance ([`openai-node` `src/client.ts`](https://github.com/openai/openai-node/blob/main/src/client.ts)). **Do NOT use `client.chat.completions.stream()`** — in `openai@7.80.0` it silently overwrites `reasoning_content` with only the last chunk via `Object.assign` ([`ChatCompletionStream.ts`](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts)). Avoid `@ai-sdk/openai` (no `reasoning_content` support) and `ai@5` / `@ai-sdk/openai-compatible@1.x` (drops `reasoning_content`). If Vercel AI SDK is adopted for UI ergonomics, require **`ai >= 7` / `@ai-sdk/openai-compatible >= 3.0.100`** (with DB persistence of `reasoning` parts and `includeUsage: true`).
5. **Strict request hygiene:** LithosAI rejects unknown request fields with `400 unknown_parameter` (notably `promptCacheKey`, `chat_template_kwargs`, `client_metadata`), rejects `n != 1` (`400 unsupported_n`), and rejects `logprobs`/`top_logprobs`/`logit_bias` even when `false` (`400 unsupported_parameter`) ([LithosAI OpenCode Guide](https://docs.lithosai.com/agent-integrations/opencode.md), [LithosAI DeepSeek Model Docs](https://docs.lithosai.com/models/deepseek-v4-1-flash.md)). Omit `temperature`, `top_p`, `presence_penalty`, `frequency_penalty`, and `thinking`; send only `reasoning_effort: "max"`.
6. **Parallel Search recommendation:** Use **`parallel-web@1.10.0`** against **`POST /v1/search`** (never `/v1beta/search`) with **`mode: "fast"`** (~700 ms, `$1 / 1,000` requests) as Intercept's **Tutor** default, reserving `mode: "basic"` (~1 s, `$5 / 1,000`) for complex multi-angle synthesis and **`POST /v1/extract`** (`mode: "fast"`, `$1 / 1,000` URLs) for targeted full-page official-doc reads ([Parallel Search Modes](https://docs.parallel.ai/search/modes), [Parallel Pricing](https://docs.parallel.ai/getting-started/pricing), [Parallel Extract Modes](https://docs.parallel.ai/extract/modes)). Always put `max_results`, `source_policy`, and `fetch_policy` inside **`advanced_settings`**, and always supply 1–5 short keyword `search_queries` — putting them at top level or omitting `search_queries` returns HTTP **422** ([Parallel Best Practices](https://docs.parallel.ai/search/best-practices.md)).
7. **LithosAI has NO `/embeddings`, `/responses`, `/batches`, `/completions`, or `/v1/messages`:** Confirmed directly from [`docs.lithosai.com/openapi.yaml`](https://docs.lithosai.com/openapi.yaml) (version `2026-09-17`). Hybrid RAG must pair LithosAI with a separate embeddings provider — recommended candidates behind an `embedTexts()` seam are **Voyage AI `voyage-4` / `voyage-4-lite`** (200M free tokens pool, `$0.06`/`$0.02` per 1M) or **OpenAI `text-embedding-3-small`** (`$0.02`/1M standard) ([Voyage Pricing](https://docs.voyageai.com/docs/pricing), [OpenAI Embeddings](https://developers.openai.com/api/docs/guides/embeddings)).

---

## 1. LithosAI Surface & Endpoint Inventory

Verified directly against [`https://docs.lithosai.com/openapi.yaml`](https://docs.lithosai.com/openapi.yaml) (`openapi: 3.1.0`, `info.version: '2026-09-17'`) and [`https://docs.lithosai.com/llms.txt`](https://docs.lithosai.com/llms.txt).

- **Base URL:** `https://api.lithosai.cloud/v1` (note `.cloud`, **not** `.com`; docs are at `docs.lithosai.com`, console at `console.lithosai.cloud`) ([OpenAPI](https://docs.lithosai.com/openapi.yaml)).
- **Authentication:** `Authorization: Bearer $LITHOSAI_API_KEY` ([Authentication](https://docs.lithosai.com/authentication)).
- **Implemented paths (complete list):**

| Method & Path | Operation ID | Status |
| --- | --- | --- |
| `GET /models` | `listModels` | Implemented — lists org-accessible model IDs (`id`, `object`, `created`, `owned_by`) ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) |
| `GET /models/{author}/{slug}` | `retrieveModel` | Implemented — retrieves single model metadata ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) |
| `POST /chat/completions` | `createChatCompletion` | Implemented — sync JSON or SSE stream ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) |
| `/completions`, `/embeddings`, `/responses`, `/batches` | — | **Explicitly NOT implemented — returns HTTP `404`** ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) |
| `/v1/messages` (Anthropic Messages API) | — | **NOT implemented — returns HTTP `404`**; Claude Code requires a local LiteLLM compatibility adapter ([Agent Integrations](https://docs.lithosai.com/agent-integrations), [Claude Code Guide](https://docs.lithosai.com/agent-integrations/claude-code)) |

> **Implication for Intercept:** Because neither `/responses` nor `/v1/messages` exists natively, Intercept's backend **must** speak OpenAI **Chat Completions** (`/v1/chat/completions`) directly to LithosAI — do **not** run a LiteLLM proxy in production (unnecessary hop, lossy translation of `reasoning_content`/caching, and LithosAI notes a March 2026 PyPI credential-stealer incident in LiteLLM `1.82.7`–`1.82.8` on its [Codex page](https://docs.lithosai.com/agent-integrations/codex)).

---

## 2. `moonshotai/Kimi-K3.1-Pro-ultra` Model Spec, Pricing & Provider Divergences

### 2.1 Core Specifications & Model ID

| Attribute | Value | Source |
| --- | --- | --- |
| Exact LithosAI Model ID | **`moonshotai/Kimi-K3.1-Pro-ultra`** (case-sensitive!) | [models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788) (live `GET /v1/models` 2026-12-16); case-sensitivity rule in [Agent Integrations](https://docs.lithosai.com/agent-integrations) |
| Speed tiers on LithosAI | Only **Ultra** is currently listed for Kimi K3.1 Pro (released on LithosAI `2026-11-04`, 250–1,000 tok/s/user) | [LithosAI Pricing](https://www.lithosai.com/pricing), [models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788) |
| Architecture | MoE, **2.8T total / 104B activated**, 93 layers (1 dense; 69 KDA + 24 Gated DSA), 896 experts (16 routed + 2 shared), 160K vocab, MXFP4 weights / MXFP8 activations (QAT) | [HF Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) |
| Context Window | **1,048,576 tokens** (1M; covers input + `max_tokens` / `max_completion_tokens` combined) | [HF Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro), [LithosAI Pricing](https://www.lithosai.com/pricing), [Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md) |
| Max Output Tokens | Up to **1,048,576** on K3.1 Pro (`max_completion_tokens` defaults to **131,072** on Kimi direct; confirm live console limit for LithosAI Ultra since LithosAI has no dedicated Kimi doc page) | [Kimi Quickstart](https://platform.kimi.ai/docs/guide/kimi-k3-1-pro-quickstart.md), [models.dev base](https://github.com/anomalyco/models.dev/blob/dev/models/moonshotai/kimi-k3.1-pro.toml) |
| Input Modalities (LithosAI) | `text`, `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `image/bmp`, `image/heic`, `image/heif`. **Video rejected** with `400: Kimi-K3 supports image input only` (unlike Moonshot direct, which accepts video) | [models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788) (live probe 2026-12-16) |
| Output Modalities | `text` (plus `reasoning_content` & `tool_calls`) | [OpenAPI](https://docs.lithosai.com/openapi.yaml), [models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788) |
| License (open weights) | Kimi K3.1 Pro License | [HF Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) |

> **Docs Gap Warning:** As of 2026-12-21, `docs.lithosai.com/llms.txt` lists model pages only for `DeepSeek-V4.1-Flash`, `GLM-5.3`, and `GLM-5.3-Flash` — there is **no `docs.lithosai.com/models/kimi-k3-1-pro.md` yet**. Cross-check `max_completion_tokens`, default limits, and rate limits in [`console.lithosai.cloud/models`](https://console.lithosai.cloud/models) and [`console.lithosai.cloud/limits`](https://console.lithosai.cloud/limits) during implementation.

### 2.2 Pricing Comparison (USD per 1M tokens)

| Provider / Tier | Input (miss) | Cache Write | Cached Input (hit) | Output (incl. reasoning) | Speed / Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| **LithosAI Ultra** (`moonshotai/Kimi-K3.1-Pro-ultra`) | **`$6.00`** | **None** | **`$0.30`** (5% of input; 20× cheaper) | **`$30.00`** | 250–1,000 tok/s/user; prepaid; implicit cache ([LithosAI Pricing](https://www.lithosai.com/pricing), [LithosAI Billing](https://docs.lithosai.com/billing)) |
| Moonshot direct standard (`kimi-k3.1-pro`) | `$2.00` | `$2.00` (`5m`) / `$4.00` (`1h`) | `$0.20` (10% of input) | `$10.00` | Batch API 60% of standard; 900s non-stream timeout ([Kimi Pricing](https://platform.kimi.ai/docs/pricing/chat), [Kimi Caching](https://platform.kimi.ai/docs/guide/context-caching.md)) |
| Moonshot direct highspeed (`kimi-k3.1-pro-highspeed`) | `$4.00` | `$4.00` (`5m`) / `$8.00` (`1h`) | `$0.20` (5% of input) | `$20.00` | Higher speed tier ([Kimi Pricing](https://platform.kimi.ai/docs/pricing/chat)) |

**LithosAI billing formula** (explicitly documented — cached tokens are a **subset** of `prompt_tokens`, NOT additive):
```text
billable_cost =
  (prompt_tokens - cached_tokens) * $6.00 / 1_000_000 +
  cached_tokens                   * $0.30 / 1_000_000 +
  completion_tokens               * $30.00 / 1_000_000
```
([LithosAI Billing](https://docs.lithosai.com/billing)). Reasoning tokens (`usage.completion_tokens_details.reasoning_tokens`) are already included inside `completion_tokens` and billed at the output rate — **do not double-count them** ([LithosAI DeepSeek Docs](https://docs.lithosai.com/models/deepseek-v4-1-flash.md), [Kimi Chat API](https://platform.kimi.ai/docs/api/chat.md)).

> **Cost-control note for Ticket #12 / #13:** At `$30/1M` output on Ultra, an unbounded `max` effort Tutor turn that emits 10K reasoning tokens costs **`$0.30` in output alone** — and those 10K reasoning tokens remain in `messages[]` on every subsequent turn (costing `$0.003` per cached turn or `$0.06` on a cache miss!). Keep non-deep Tutor checks/grading concise or evaluate whether a separate model tier (e.g., `deepseek-ai/DeepSeek-V4.1-Flash` at `$0.15/$0.003/$0.60`) should handle background tasks such as session titles, classification, or memory extraction.

### 2.3 Moonshot Direct vs. LithosAI Parameter Divergences

| Parameter | Moonshot Direct (`platform.kimi.ai`) | LithosAI (`api.lithosai.cloud/v1`) | Intercept Rule |
| --- | --- | --- | --- |
| `reasoning_effort` | `"low"` / `"high"` / `"max"` (default `"max"`); cannot disable | Live probe 2026-12-16: `"none"` / `"low"` / `"high"` / `"max"` (default `"max"`); invalid values silently accepted and still reason ([models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788)) | Always explicitly send **`reasoning_effort: "max"`** (never switch mid-session!) |
| `thinking` object | **Not supported** on K3 series ([Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md)) | Live probe accepted `thinking.type = "disabled"` ([models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788)) | **Omit `thinking`** — portable across both LithosAI and Moonshot |
| `temperature` / `top_p` | **Fixed** at `1.0` / `0.95`; passing any other value errors ([Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md)) | Wire schema allows `0..2` / `(0, 1]`, but sampling constraints are **per model** ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) | **Omit both** `temperature` and `top_p` (and `top_k`) |
| `presence_penalty` / `frequency_penalty` | Fixed at `0` ([Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md)) | Accepted in OpenAPI schema ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) | **Omit both** |
| `n` | Fixed at `1` | Must be `1`; else `400 unsupported_n` ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) | Omit or `1` |
| `logprobs`, `top_logprobs`, `logit_bias` | Unsupported | `400 unsupported_parameter` (even `logprobs: false`!) ([LithosAI DeepSeek Docs](https://docs.lithosai.com/models/deepseek-v4-1-flash.md)) | **Never send** |
| `prompt_cache_options` | `{ mode: "implicit", ttl: "5m" \| "1h" }` ([Kimi Caching](https://platform.kimi.ai/docs/guide/context-caching.md)) | **Not in LithosAI OpenAPI** — unknown fields trigger `400 unknown_parameter` ([OpenAPI](https://docs.lithosai.com/openapi.yaml), [OpenCode Guide](https://docs.lithosai.com/agent-integrations/opencode.md)) | **Never send** to LithosAI (`promptCacheKey` also triggers `400 unknown_parameter`) |
| `stop` | Supported | **Pitfall:** matched inside `reasoning_content` too — can cut off the turn before `content` begins ([LithosAI DeepSeek Docs](https://docs.lithosai.com/models/deepseek-v4-1-flash.md)) | **Avoid `stop` sequences** |
| `response_format` | `json_object`, `json_schema` (strict supported; nested objects, `anyOf`/`oneOf`/`$ref`, does **not** break prefix cache) ([Kimi `response_format`](https://platform.kimi.ai/docs/guide/response_format)) | `text`, `json_object`, strict `json_schema` live-verified on `Kimi-K3.1-Pro-ultra` ([models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788)) | Safe to toggle per request; parse **only** `choices[0].message.content` |
| `tool_choice` | `"auto"` / `"none"` / `"required"` ([Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md)) | `"auto"`, `"none"`, `"required"`, and named function live-verified ([models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788)) | Safe; tool `parameters` **must** be valid JSON Schema objects or LithosAI returns `400 invalid 'parameters' schema` ([Agent Integrations](https://docs.lithosai.com/agent-integrations)) |

---

## 3. Exact Chat Completions Request, Response & SSE Contract

### 3.1 Request Body (`POST https://api.lithosai.cloud/v1/chat/completions`)

```json
{
  "model": "moonshotai/Kimi-K3.1-Pro-ultra",
  "reasoning_effort": "max",
  "max_completion_tokens": 32768,
  "stream": true,
  "stream_options": { "include_usage": true },
  "tools": [/* OpenAI function tool objects with strict JSON Schema parameters */],
  "tool_choice": "auto",
  "messages": [
    { "role": "system", "content": "<stable Tutor prefix>" },
    { "role": "user", "content": "<turn 1>" },
    {
      "role": "assistant",
      "reasoning_content": "<EXACT reasoning_content returned on turn 1>",
      "content": null,
      "tool_calls": [
        {
          "id": "search_official_docs:0",
          "type": "function",
          "function": { "name": "search_official_docs", "arguments": "{\"objective\":\"...\",\"search_queries\":[\"...\"]}" }
        }
      ]
    },
    {
      "role": "tool",
      "tool_call_id": "search_official_docs:0",
      "content": "<JSON search results>"
    }
  ]
}
```

- **Important `openapi.yaml` discrepancy:** LithosAI's OpenAPI `ChatCompletionRequestMessage` lists `role`, `content`, `name`, `tool_calls`, `tool_call_id` and omits `reasoning_content` (the spec notes it documents a "currently supported subset") ([OpenAPI](https://docs.lithosai.com/openapi.yaml)). Live probing confirms assistant turns carrying `reasoning_content` in history return HTTP `200` on LithosAI ([models.dev#16788](https://github.com/anomalyco/models.dev/pull/16788) diff comment on `DeepSeek-V4.1-Flash.toml`). **Run one startup/CI contract test against `Kimi-K3.1-Pro-ultra` specifically verifying `reasoning_content` echo returns HTTP 200 and influences the follow-up answer** (using the HuggingFace 5-number test prompt from [Section 5 of the HF Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro)).
- **`max_completion_tokens` vs `max_tokens`:** LithosAI accepts both; they cover **reasoning + final answer combined** ([OpenAPI](https://docs.lithosai.com/openapi.yaml), [Agent Integrations](https://docs.lithosai.com/agent-integrations)). Selecting `reasoning_effort: "max"` **does not increase** the output budget! Kimi recommends **`>= 16,000`** for multi-step tool calls ([Kimi Thinking Models](https://platform.kimi.ai/docs/guide/use-thinking-models)). Recommend **`32,768`–`65,536`** for `max`-effort Tutor turns and **always check `finish_reason === "length"`** (which yields truncated or empty `content` when reasoning exhausts the budget).
- **Strict JSON Schema validation for tools:** LithosAI validates every tool's `parameters` strictly; non-object or malformed schemas are rejected with `400 invalid 'parameters' schema` ([Agent Integrations](https://docs.lithosai.com/agent-integrations)).

### 3.2 Streaming SSE Chunk Sequence

Verbatim from [`docs.lithosai.com/openapi.yaml`](https://docs.lithosai.com/openapi.yaml) and [`docs.lithosai.com/models/deepseek-v4-1-flash.md`](https://docs.lithosai.com/models/deepseek-v4-1-flash.md), cross-checked with [Kimi Streaming](https://platform.kimi.ai/docs/guide/utilize-the-streaming-output-feature-of-kimi-api.md):

1. **Opening chunk:** `choices[0].delta = { role: "assistant" }` — **omits `usage`**.
2. **Reasoning chunks:** `choices[0].delta.reasoning_content` string fragments — **always arrive before `content` and `tool_calls`**. Append fragments; never overwrite. Most chunks on LithosAI carry a `usage` object.
3. **Content or tool-call chunks:**
   - Text: `choices[0].delta.content` fragments.
   - Tools: `choices[0].delta.tool_calls[]` keyed by `index`. `id`, `type`, and `function.name` arrive **only in the first fragment** for that `index`; `function.arguments` arrives as JSON string fragments — append and `JSON.parse()` **only after the stream ends**.
4. **Finish chunk:** `choices[0].finish_reason` (`"stop" | "length" | "tool_calls" | "content_filter"`) — **omits `usage`**.
5. **Final usage chunk:** `choices: []` (**empty array!**) with full `usage` totals:
   ```json
   {
     "choices": [],
     "usage": {
       "prompt_tokens": 4120,
       "completion_tokens": 1840,
       "total_tokens": 5960,
       "prompt_tokens_details": { "cached_tokens": 3584 },
       "completion_tokens_details": { "reasoning_tokens": 1410 }
     }
   }
   ```
   On LithosAI, **every stream ends with a usage chunk with or without `stream_options.include_usage`** ([LithosAI DeepSeek Docs](https://docs.lithosai.com/models/deepseek-v4-1-flash.md)). Still pass `stream_options: { include_usage: true }` for portability to Moonshot direct / OpenAI-compatible hosts ([Kimi Caching](https://platform.kimi.ai/docs/guide/context-caching.md)). Always guard `if (!chunk.choices.length)` **after** recording `chunk.usage` — otherwise you drop token totals!
6. **Terminator:** literal non-JSON SSE frame `data: [DONE]` ([OpenAPI](https://docs.lithosai.com/openapi.yaml)).

### 3.3 Preserved Thinking Multi-Turn Contract

From [Kimi Thinking Models](https://platform.kimi.ai/docs/guide/use-thinking-models) and [Kimi K3.1 Pro Model Card](https://huggingface.co/moonshotai/Kimi-K3.1-Pro):

- **Rule:** Both in multi-turn chat **and** inside multi-step tool-call loops, persist and replay the **entire** assistant message returned by the API — `role`, `content` (or `null`/empty when calling tools), `reasoning_content`, and `tool_calls` — before appending `role: "tool"` messages.
- **Database schema consequence (Ticket #13):** Store `reasoning_content` (nullable `text`) alongside `content` and `tool_calls` on every assistant message row in Postgres! Never reconstruct history solely from user-visible `content`.
- **UI display vs. wire replay:** You may collapse or hide `reasoning_content` in the **Tutor** UI, **or** show a collapsible "Thinking" trace — but the backend **must still replay it verbatim** in `messages[]` on subsequent turns within the active context window.
- **Context growth & compaction:** Because `reasoning_content` stays in context and is billed on every turn, plan compaction boundaries cleanly (e.g., at **Lesson** transitions or soft token thresholds well below 1M — e.g., 150K–200K tokens — summarizing prior turns while preserving the latest **Learner Memory** snapshot). Note that compacting resets the prefix cache from the compaction point onward.

---

## 4. Rate Limits, Error Shapes & Retry Policy

### 4.1 Three Independent Continuously-Refilling Buckets

Per [`docs.lithosai.com/rate-limits`](https://docs.lithosai.com/rate-limits):

- Every organization has **three per-minute buckets per model**: `requests`, `input_tokens`, and `output_tokens`.
- **All API keys in the organization share the same budgets and prepaid balance** — creating separate keys separates analytics attribution, not rate limits.
- Buckets **refill continuously** (token bucket), not on clock-minute boundaries, and bucket capacity is independent of per-minute rate — treat `remaining` as a **balance**, not `limit - spend`.
- **Headers returned on every admitted request and every 429 refusal:**

| Header | Meaning |
| --- | --- |
| `x-ratelimit-limit-requests` / `-remaining-requests` / `-reset-requests` | Request bucket capacity, balance, and time until full (e.g., `1s`) |
| `x-ratelimit-limit-tokens` / `-remaining-tokens` / `-reset-tokens` | Same for whichever token bucket (`input_tokens` or `output_tokens`) is nearer its limit |
| `retry-after-ms` | **Preferred** wait hint in milliseconds (more precise) |
| `retry-after` | Fallback wait hint in seconds |
| `x-should-retry` | If `false`, **never retry** regardless of status code |

### 4.2 Exact Error Shapes & Retry Matrix

**Three distinct HTTP 400 body shapes** exist in [`openapi.yaml`](https://docs.lithosai.com/openapi.yaml) — error parsers must handle all three:
1. Envelope JSON (`ErrorResponse`): `{ error: { message, type, param, code } }` (codes: `invalid_json`, `model_required`, `request_too_large`, `unsupported_parameter`, `unknown_parameter`, `unsupported_n`).
2. Flat JSON (`ValidationErrorResponse`): `{ object: "error", message, type, param, code: <integer> }` (for invalid parameter values like out-of-range `temperature`).
3. Plain text (`text/plain`): e.g. `inference error: BadRequest - ...`.

| HTTP Status | `error.code` / `error.type` | Retry? | Action |
| --- | --- | --- | --- |
| `400` | `invalid_json`, `unknown_parameter`, `unsupported_parameter`, `unsupported_n`, `request_too_large`, or flat validation error | **NO** | Fix request payload; log & alert |
| `401` | `invalid_request_error` (`code` absent!) | **NO** | Key missing/revoked; alert ops |
| `402` | `insufficient_quota` (`x-should-retry: false`) | **NO** | Prepaid balance exhausted (`$5–$5,000` top-up or auto-reload at [`console.lithosai.cloud/billing`](https://console.lithosai.cloud/billing)) ([Billing](https://docs.lithosai.com/billing)) |
| `404` | `model_not_found` | **NO** | Wrong model ID or unimplemented path |
| `429` | `rate_limit_exceeded` (`error.type` = `requests` \| `input_tokens` \| `output_tokens`) or `provider_overloaded` | **YES** (unless `x-should-retry: false`) | Sleep `retry-after-ms` → else `retry-after` → else jittered exponential backoff |
| `5xx` | Upstream / server error | **YES** (unless `x-should-retry: false`) | Jittered exponential backoff |

**Auto-reload pitfall ([Billing](https://docs.lithosai.com/billing)):** If a saved card charge fails, LithosAI **disarms auto-reload** and emails org admins rather than retrying the card — wire a `402 insufficient_quota` alert in Intercept's VPS monitoring so silent downtime is caught immediately!

**How `openai@7.80.0` handles retries automatically** ([`src/client.ts`](https://github.com/openai/openai-node/blob/main/src/client.ts), [PR #3315](https://github.com/openai/openai-node/pull/3315) merged `2026-12-17`):
- Obeys `x-should-retry: false` (stops) and `true` (retries) first.
- Retries `408`, `409`, `429`, `>= 500`, and connection/timeout errors (`maxRetries: 2` by default). Does **not** retry `400`, `401`, `402`, or `404`.
- Parses `retry-after-ms` first, then `retry-after` (seconds or HTTP date — PR #3315 fixed invalid negative `retry-after-ms` falling through to `retry-after`), falling back to jittered exponential backoff (`0.5s` initial, `8.0s` cap, up to `-25%` jitter) if missing, invalid, or **`> 60,000 ms`**.
- **Single extra rule for Intercept:** Always pass `maxRetries: 2` (or `3`), expose `onRetry` / `onCallFinished` observers for rate-limit telemetry, and **never retry after SSE bytes have already started streaming to the browser** (if a stream drops mid-generation, emit a recoverable stream error event).

---

## 5. Prompt-Cache Prefix Maximization Strategy (Intercept Tutor)

Because LithosAI bills cached input at **`$0.30/1M` vs. `$6.00/1M` uncached (95% discount, zero cache-write fee)** ([LithosAI Pricing](https://www.lithosai.com/pricing), [LithosAI Billing](https://docs.lithosai.com/billing)), and prefix caching matches byte-for-byte from token 0 ([Kimi Caching](https://platform.kimi.ai/docs/guide/context-caching.md)):

**Optimal message ordering (most stable → most volatile):**

1. **System message (byte-identical across all Learners & sessions):**
   - Core **Tutor** persona, CCAR-F coaching pedagogy, citation rules, tool-use policy, safety rules.
   - Zero timestamps, zero UUIDs, zero Learner names, zero dynamic dates!
2. **Tool definitions (`tools[]` in fixed deterministic key/array order):**
   - Keep the exact same `tools` array on every request in a session — even across tool-loop turns and follow-ups ([Parallel Best Practices](https://docs.parallel.ai/search/best-practices.md)).
   - Never toggle `reasoning_effort` mid-session — **switching `reasoning_effort` invalidates prefix-cache hits** ([Kimi Models Overview](https://platform.kimi.ai/docs/api/models-overview.md)).
3. **Stable Curriculum Prefix (shared across all Learners inside the same Lesson/Topic):**
   - Official **Exam Domain** / **Exam Scenario** blueprint + canonical **Lesson** reference notes (placed before any Learner-specific text).
   - *Note:* Cache is isolated per org on Kimi/LithosAI, so all **Learners** in the same **Lesson** share this warm prefix!
4. **Session-Stable Context (injected once at session start, appended after Lesson prefix):**
   - Initial **Learner Memory** snapshot for this session (only updated at session boundaries or appended as a late context message when a **Test** updates mastery — never mutate earlier messages in place!).
   - *Tip:* Put `Today is YYYY-MM-DD` (if needed) in a session-start tail block or tool response, **never** inside the system prompt!
5. **Append-only Conversation Tail:**
   - Alternating `user`, full `assistant` (with `reasoning_content` + `tool_calls`), and `tool` messages.
   - **Volatile Widget state:** Inject current **Widget** state JSON right inside the latest `user` turn (e.g., `<widget_state>...</widget_state>`), **never** by rewriting the system prompt! That keeps 100% of prior history cache-warm.
6. **Per-request `response_format`:** Safe to toggle for structured **Test** grading or JSON extraction without invalidating the prefix cache ([Kimi `response_format`](https://platform.kimi.ai/docs/guide/response_format)).

---

## 6. SDK Comparison & Architecture Recommendation

Verified directly against live npm dist-tags and GitHub `main` source code on **2026-12-21**:

| Option | Latest Version | Serializes `reasoning_content` on input? | `reasoning_effort: "max"`? | Handles empty `choices: []` final usage chunk? | Unknown-param / `reasoning_content` risk | Verdict |
| --- | --- | --- | --- | --- | --- | --- |
| **`openai` TS SDK (`create({ stream: true })`) + thin wrapper** | **`7.80.0`** | **Yes** (typed via tiny local augmentation/interface; raw JSON passed untouched) | **Yes** (`Shared.ReasoningEffort` includes `'max'`) ([`shared.ts`](https://github.com/openai/openai-node/blob/main/src/resources/shared.ts)) | **Yes** (manual loop reads `chunk.usage` before `if (!chunk.choices.length) continue`) | **Lowest** — sends only fields you explicitly construct; built-in `retry-after-ms`/`x-should-retry`/non-retry-402; `.withResponse()` exposes rate-limit headers | **RECOMMENDED** |
| `openai` TS SDK (`chat.completions.stream()`) | `7.80.0` | **CORRUPTS** `reasoning_content`! | Yes | Yes | **CRITICAL BUG:** [`ChatCompletionStream.ts`](https://github.com/openai/openai-node/blob/main/src/lib/ChatCompletionStream.ts) omits `reasoning_content` from destructured delta fields and runs `Object.assign(choice.message, rest)`, **overwriting** earlier chunks with only the last fragment! | **DO NOT USE** |
| Vercel AI SDK v7 (`ai` + `@ai-sdk/openai-compatible`) | `ai@7.1.16`, `@ai-sdk/openai-compatible@3.0.110` | **Yes** — unconditionally emits `reasoning_content` whenever `reasoning.length > 0` ([`convert-to-openai-compatible-chat-messages.ts`](https://github.com/vercel/ai/blob/main/packages/openai-compatible/src/chat/convert-to-openai-compatible-chat-messages.ts)) | **Yes** (`z.string().nullish()`; portable `max` added in `3.0.7x`) ([`options.ts`](https://github.com/vercel/ai/blob/main/packages/openai-compatible/src/chat/openai-compatible-chat-language-model-options.ts)) | **Yes** (`value.usage` captured before `choice?.delta == null` guard; `finishReason` flushed at end; `cache_write_tokens` fixed in `3.0.100`) ([`openai-compatible-chat-language-model.ts`](https://github.com/vercel/ai/blob/main/packages/openai-compatible/src/chat/openai-compatible-chat-language-model.ts)) | Medium — `includeUsage` defaults to `false` (must set `true`); caller must persist full `reasoning` parts in Postgres or `convertToModelMessages()` silently drops them; check `max_tokens` & no injected extra fields | Viable **only** if pinning `ai >= 7` & `@ai-sdk/openai-compatible >= 3.0.100` with wire-payload tests |
| Vercel AI SDK v6 (`ai@6.0.351` + `@ai-sdk/openai-compatible@2.0.96`) | `2.0.96` | **Yes** (emits `reasoning_content` when `reasoning.length > 0`) | Check version-specific mapping | Check version | Higher — misses v7 `3.0.100` cache-write & `max` reasoning fixes | Avoid for greenfield |
| Vercel AI SDK v5 (`ai@5.0.302` + `@ai-sdk/openai-compatible@1.0.65`) | `1.0.65` | **NO** — completely omits `reasoning_content`! | No | — | **Breaks Preserved Thinking** | **DO NOT USE** |
| `@ai-sdk/openai` (Chat Completions or Responses) | latest | **NO** — zero `reasoning_content` handling; Responses uses proprietary `summary[]` + `encrypted_content` ([`vercel/ai#18511`](https://github.com/vercel/ai/issues/18511)) | OpenAI-only semantics | — | Incompatible with LithosAI | **DO NOT USE** |

### Recommended Thin `openai@7.80.0` Streaming & Tool-Loop Pattern

```ts
import OpenAI from "openai";

export type KimiMessage =
  | OpenAI.Chat.ChatCompletionMessageParam
  | {
      role: "assistant";
      content: string | null;
      reasoning_content?: string | null;
      tool_calls?: OpenAI.Chat.ChatCompletionMessageToolCall[];
    };

export const lithos = new OpenAI({
  apiKey: process.env.LITHOSAI_API_KEY!,
  baseURL: "https://api.lithosai.cloud/v1",
  maxRetries: 2, // Obeys x-should-retry, retry-after-ms > retry-after, skips 400/401/402/404
  timeout: 120_000,
});

interface AccumulatedTurn {
  role: "assistant";
  content: string | null;
  reasoning_content: string;
  tool_calls: OpenAI.Chat.ChatCompletionMessageToolCall[];
  finish_reason: string | null;
  usage: OpenAI.CompletionUsage | null;
}

export async function streamKimiTurn(
  messages: KimiMessage[],
  tools: OpenAI.Chat.ChatCompletionTool[],
  onEvent: (ev: { type: "reasoning" | "text"; delta: string }) => void,
  signal?: AbortSignal,
): Promise<AccumulatedTurn> {
  const { data: stream } = await lithos.chat.completions
    .create(
      {
        model: "moonshotai/Kimi-K3.1-Pro-ultra",
        messages: messages as OpenAI.Chat.ChatCompletionMessageParam[],
        tools,
        tool_choice: "auto",
        reasoning_effort: "max",
        max_completion_tokens: 32_768,
        stream: true,
        stream_options: { include_usage: true },
        // Omit temperature, top_p, penalties, stop, logprobs, promptCacheKey
      },
      { signal },
    )
    .withResponse();

  let content = "";
  let reasoning_content = "";
  let finish_reason: string | null = null;
  let usage: OpenAI.CompletionUsage | null = null;
  const toolMap = new Map<number, { id: string; type: "function"; function: { name: string; arguments: string } }>();

  for await (const chunk of stream) {
    if (chunk.usage) usage = chunk.usage; // MUST run before choices.length guard!
    const choice = chunk.choices[0];
    if (!choice) continue; // Final chunk before [DONE] has choices: []

    if (choice.finish_reason) finish_reason = choice.finish_reason;
    const delta = choice.delta as typeof choice.delta & { reasoning_content?: string | null };

    if (delta.reasoning_content) {
      reasoning_content += delta.reasoning_content;
      onEvent({ type: "reasoning", delta: delta.reasoning_content });
    }
    if (delta.content) {
      content += delta.content;
      onEvent({ type: "text", delta: delta.content });
    }
    for (const tc of delta.tool_calls ?? []) {
      const entry = toolMap.get(tc.index) ?? {
        id: "",
        type: "function" as const,
        function: { name: "", arguments: "" },
      };
      if (tc.id) entry.id = tc.id;
      if (tc.function?.name) entry.function.name = tc.function.name;
      if (tc.function?.arguments) entry.function.arguments += tc.function.arguments;
      toolMap.set(tc.index, entry);
    }
  }

  return {
    role: "assistant",
    content: toolMap.size > 0 ? content || null : content,
    reasoning_content,
    tool_calls: [...toolMap.entries()].sort(([a], [b]) => a - b).map(([, v]) => v),
    finish_reason,
    usage,
  };
}
```

---

## 7. Parallel Search & Extract API Integration (`parallel-web@1.10.0`)

Verified against [`docs.parallel.ai`](https://docs.parallel.ai/search/best-practices.md), [`parallel-web/parallel-sdk-typescript`](https://github.com/parallel-web/parallel-sdk-typescript) (`v1.10.0`, published `2026-12-18`), and its OpenAPI-generated [`src/resources/top-level.ts`](https://github.com/parallel-web/parallel-sdk-typescript/blob/main/src/resources/top-level.ts).

### 7.1 Endpoints, SDK Defaults & Critical 422 Pitfall

- **Use `/v1/search` and `/v1/extract`** (`client.search(...)` and `client.extract(...)` in `parallel-web@1.10.0`) — **never** `/v1beta/*` for new integrations ([Parallel Rate Limits](https://docs.parallel.ai/getting-started/rate-limits), [`client.ts`](https://github.com/parallel-web/parallel-sdk-typescript/blob/main/src/client.ts)).
- **Auth & base URL:** Reads `PARALLEL_API_KEY` (`x-api-key` header) and `PARALLEL_BASE_URL` (default `https://api.parallel.ai`). Default `maxRetries: 2`, default `timeout: 60_000 ms` ([`README.md`](https://github.com/parallel-web/parallel-sdk-typescript/blob/main/README.md), [`client.ts`](https://github.com/parallel-web/parallel-sdk-typescript/blob/main/src/client.ts)).
- **CRITICAL 422 PITFALL (v1 vs v1beta):**
  - On **`POST /v1/search`**: **`search_queries` is REQUIRED** (1–5 short 3–6 word keyword queries, <=200 chars each; queries >5 are dropped with a warning). **`max_results`, `source_policy`, `fetch_policy`, and `location` MUST be nested inside `advanced_settings`.** Sending only `objective`, or placing those fields at the top level, returns **HTTP `422`** ([Parallel Search Modes](https://docs.parallel.ai/search/modes), [Parallel Best Practices](https://docs.parallel.ai/search/best-practices.md)).
  - On **`POST /v1/extract`**: **`full_content`, `fetch_policy`, `excerpt_settings`, and `links` MUST be nested inside `advanced_settings`.** Sending v1beta top-level `excerpts`, `full_content`, or `fetch_policy` returns **HTTP `422`** ([Parallel Advanced Extract Settings](https://docs.parallel.ai/extract/advanced-extract-settings)).

### 7.2 Modes, Latency, Pricing & EU Residency

| Endpoint & Mode | Typical Latency | Pricing (USD) | EU Endpoint (`eu.parallel.ai`) | Notes |
| --- | --- | --- | --- | --- |
| `POST /v1/search` `turbo` | ~200 ms (p50) | `$1 / 1,000` reqs (+ `$1/1k` results >10) | Yes | EN/JA only; **NO path prefixes in `source_policy`** ([Source Policy](https://docs.parallel.ai/resources/source-policy)) |
| **`POST /v1/search` `fast`** | **~700 ms** | **`$1 / 1,000` reqs** (+ `$1/1k` results >10) | **Yes** | **Recommended Tutor default**; supports domain/path prefixes |
| `POST /v1/search` `basic` | ~1 s | `$5 / 1,000` reqs (+ `$1/1k` results >10) | Yes | Extended snippets; best with 2–3 queries |
| `POST /v1/search` `advanced` (API default!) | ~3 s | `$5 / 1,000` reqs (+ `$1/1k` results >10) | **NO (`422`!)** | Highest multi-hop depth; **always set `mode` explicitly!** |
| **`POST /v1/extract` `fast`** (default) | Seconds | **`$1 / 1,000` URLs** | **Yes** | JS-rendered pages & PDFs; up to 20 URLs/req |
| `POST /v1/extract` `advanced` | **20 s – 2 min / URL** | `$5 / 1,000` URLs | **NO (`422`!)** | Clicks/forms/pagination; **unsuitable for sync Tutor turns** |

Sources: [Search Modes](https://docs.parallel.ai/search/modes), [Extract Modes](https://docs.parallel.ai/extract/modes), [Pricing](https://docs.parallel.ai/getting-started/pricing), [EU Data Residency](https://docs.parallel.ai/resources/eu-data-residency), [Changelog (Dec 17–18, 2026)](https://docs.parallel.ai/resources/changelog).

### 7.3 Key Field Limits, Rate Limits & Error Handling

- **`max_results`:** Default `10`; public Search caps at **`20`** (values >20 clamped with warning) ([Advanced Search Settings](https://docs.parallel.ai/search/advanced-search-settings)).
- **`max_chars_total`:** Top-level field controlling total excerpt characters across all results (does not affect price!) ([Best Practices](https://docs.parallel.ai/search/best-practices.md), [Pricing](https://docs.parallel.ai/getting-started/pricing)).
- **`client_model`:** Optional optimization hint — omit when calling from Kimi K3.1 Pro until Parallel documents Kimi identifiers (documented examples are `claude-opus-5`, `gpt-6-astra`, `gemini-3.8-flash`) ([Best Practices](https://docs.parallel.ai/search/best-practices.md)).
- **`session_id`:** Up to 1,000 chars; pass one ID per **Tutor** turn/task across chained Search + Extract calls ([Best Practices](https://docs.parallel.ai/search/best-practices.md)).
- **`source_policy`:** `include_domains`, `exclude_domains`, `after_date` (`YYYY-MM-DD`). **Hard limit: 200 combined entries** across include + exclude. Path prefixes (e.g. `platform.claude.com/docs`) are **case-sensitive**, segment-boundary matched, and **unsupported in `turbo` mode** ([Source Policy](https://docs.parallel.ai/resources/source-policy)).
- **`fetch_policy`:** By default, Search serves **indexed content only** (no live fetch, fast). Setting `fetch_policy.max_age_seconds` (minimum **`600`** seconds / 10 min) triggers live fetching when stale and adds latency ([Advanced Search Settings](https://docs.parallel.ai/search/advanced-search-settings), [Advanced Extract Settings](https://docs.parallel.ai/extract/advanced-extract-settings)). On Extract, default is dynamic (may live-fetch); set `timeout_seconds: 0` for cache-only ([EU Data Residency](https://docs.parallel.ai/resources/eu-data-residency)).
- **EU Data Residency:** Set `baseURL: "https://eu.parallel.ai"` (or `PARALLEL_BASE_URL`). Zero data retention by default; Search serves strictly from EU index (no live fetches); **omitting `mode` returns `422`** because `advanced` is unavailable in EU; fresh API keys take ~1 hour to activate on EU ([EU Data Residency](https://docs.parallel.ai/resources/eu-data-residency)).
- **Rate limits (rolling 60-second window, NOT clock minute!):** Search **`600 req/min`**, Extract **`600 req/min`**, Extract `advanced` **`120 req/min`** ([Rate Limits](https://docs.parallel.ai/getting-started/rate-limits), [Warnings & Errors](https://docs.parallel.ai/resources/warnings-and-errors)).
- **SDK error classes (`parallel-web/src/core/error.ts`):** `BadRequestError` (400), `AuthenticationError` (401), `PermissionDeniedError` (403), `NotFoundError` (404), `ConflictError` (409), `UnprocessableEntityError` (422 — schema bug, **never retry**), `RateLimitError` (429 — retry), `InternalServerError` (`>=500` — retry), `APIConnectionError`, `APIConnectionTimeoutError`, `APIUserAbortError`. Note HTTP `402` (no credit) and `529` (overloaded) also occur per [Warnings & Errors](https://docs.parallel.ai/resources/warnings-and-errors) — `402` falls through to generic `APIError` and must not be retried.
- **Extract partial errors:** Failed individual URLs do not fail the HTTP request — check `extract.errors[]` (`error_type`: `fetch_error` | `timeout`) alongside `extract.results[]` ([Extract Modes](https://docs.parallel.ai/extract/modes), [`top-level.ts`](https://github.com/parallel-web/parallel-sdk-typescript/blob/main/src/resources/top-level.ts)).

### 7.4 Recommended Tutor Mode & OpenAI Tool Definitions

- **Default live search (`search_official_docs`):** `mode: "fast"`, `max_chars_total: 12000`, `advanced_settings: { max_results: 6, source_policy: { include_domains: ["platform.claude.com/docs", "docs.anthropic.com", "www.anthropic.com", "github.com/anthropics", "modelcontextprotocol.io"] } }` (**enforced server-side**, never delegated to model input — prevents jailbreaking source quality!). Expose a separate toggle or second tool if general non-Anthropic web search is ever needed (Ticket #12 decision).
- **Deep doc read (`read_doc_page`, optional):** `POST /v1/extract`, `mode: "fast"`, server-enforced URL allowlist matching the same official domains (prevent SSRF/open-web drift), `max_chars_total: 15000`, `urls.slice(0, 3)`.

```ts
export const tutorSearchTool: OpenAI.Chat.ChatCompletionTool = {
  type: "function",
  function: {
    name: "search_official_docs",
    description:
      "Search official Anthropic Claude, Claude Code, Agent SDK, and MCP documentation. Returns titles, URLs, publish dates, and relevant markdown excerpts.",
    parameters: {
      type: "object",
      properties: {
        objective: {
          type: "string",
          description:
            "Concise standalone sentence describing the documentation fact or API behavior needed.",
        },
        search_queries: {
          type: "array",
          description:
            "1 to 3 short keyword queries (3-6 words each). Do NOT pass full questions or site: operators.",
          items: { type: "string" },
          minItems: 1,
          maxItems: 3,
        },
      },
      required: ["objective", "search_queries"],
      additionalProperties: false,
    },
  },
};
```

*(Adapted from [Parallel Search Tool Definition](https://docs.parallel.ai/search/best-practices.md#search-tool-definition); satisfies LithosAI's strict JSON Schema validator.)*

---

## 8. Handling LithosAI's Lack of `/embeddings` (for Hybrid RAG)

Because LithosAI explicitly returns **`404` on `/embeddings`** ([OpenAPI](https://docs.lithosai.com/openapi.yaml)) — and Anthropic itself directs developers to Voyage AI for embeddings ([Claude Embeddings Docs](https://platform.claude.com/docs/en/build-with-claude/embeddings)) — Intercept must wire a **separate embeddings provider** behind a small `embedTexts(texts: string[], kind: "document" | "query"): Promise<number[][]>` seam.

| Provider / Model | Price per 1M input tokens | Default / Supported Dims | Context | Notes |
| --- | ---: | --- | ---: | --- |
| **Voyage AI `voyage-4`** | `$0.06` (**200M free tokens pool** per account!) | `1024` (default); `256`, `512`, `2048` | 32K | Shared vector space across `voyage-4-lite`/`voyage-4`/`voyage-4-large`; Anthropic-recommended partner ([Voyage Pricing](https://docs.voyageai.com/docs/pricing), [Voyage Embeddings](https://docs.voyageai.com/docs/embeddings)) |
| Voyage AI `voyage-4-large` | `$0.12` (200M free pool) | `1024` (default); `256`, `512`, `2048` | 32K | Highest quality; can index docs with `large` and query with `lite` (shared space!) |
| Voyage AI `voyage-4-lite` | `$0.02` (200M free pool) | `1024` (default); `256`, `512`, `2048` | 32K | Ultra-cheap query-time embeddings |
| **OpenAI `text-embedding-3-small`** | `$0.02` (`$0.01` Batch) | `1536` (default; reducible via `dimensions`) | 8,191 | Drop-in `openai@7.80.0` SDK reuse (separate `baseURL`/key), zero extra vendor SDK ([OpenAI Embeddings](https://developers.openai.com/api/docs/guides/embeddings)) |
| OpenAI `text-embedding-3-large` | `$0.13` (`$0.065` Batch) | `3072` (default; reducible via `dimensions`) | 8,191 | Higher recall if needed |

**Sizing note for Ticket #12 / #13:** A curated CCAR-F corpus (Exam Guide + official Anthropic docs pages) is only a few million tokens total — re-indexing costs pennies on either provider, and Voyage's 200M free token pool covers years of CCAR-F indexing and **Tutor** queries. Remember to pin **embedding model + dimension** in the vector-table metadata so model upgrades trigger a clean re-index rather than silent cosine-space corruption.

---

## 9. Pitfalls Checklist & Action Pointers

- [ ] **Exact model casing:** `moonshotai/Kimi-K3.1-Pro-ultra` (not lowercase `kimi-k3.1-pro-ultra` — returns `404 model_not_found`).
- [ ] **Never use `lithos.chat.completions.stream()`** in `openai@7.80.0` — silently overwrites `reasoning_content` via `Object.assign`. Use `.create({ stream: true })`.
- [ ] **Read `chunk.usage` before `if (!chunk.choices.length) continue`** — LithosAI's final usage chunk has `choices: []`.
- [ ] **Never pass `temperature`, `top_p`, `thinking`, `stop`, `logprobs` (even `false`), `promptCacheKey`, or `prompt_cache_options`** to LithosAI.
- [ ] **Never switch `reasoning_effort` mid-session** — invalidates prefix cache.
- [ ] **Set `max_completion_tokens >= 16_000` (recommend `32_768`–`65_536`)** and handle `finish_reason: "length"` — reasoning shares output budget with `content`!
- [ ] **Persist `reasoning_content` + `tool_calls` in Postgres** for every assistant message and replay verbatim (Preserved Thinking). Add a live contract test verifying LithosAI echoes and attends to `reasoning_content`.
- [ ] **Monitor `402 insufficient_quota` & disarmed auto-reload** — never retry `402` or any `x-should-retry: false`.
- [ ] **Always send `search_queries` (1–3 short keyword strings) and nest `max_results`/`source_policy`/`fetch_policy` inside `advanced_settings`** on Parallel `/v1/search` — top-level fields trigger `422`.
- [ ] **Always set `mode: "fast"` explicitly on Parallel** — default is `advanced` (`5×` cost, `4×` latency, and `422` on EU endpoint). Do not use `turbo` with `source_policy` path prefixes.
- [ ] **Enforce official-doc `include_domains` server-side** in tool execution (and allowlist URLs for `/v1/extract`).
- [ ] **Check `extract.errors[]`**, not just HTTP status, when using Parallel `/v1/extract`.
