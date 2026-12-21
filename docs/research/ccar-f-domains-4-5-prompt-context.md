# CCAR-F Domains 4 & 5 Technical Spec: Prompt Engineering, Structured Output, Context & Reliability

> **Verification snapshot:** December 2026 · **Primary API version:** `anthropic-version: 2026-10-21` · **Exam blueprint:** Claude Certified Architect – Foundations (CCAR-F) Exam Guide v1.2 (Dec 9, 2026)  
> **Scope:** Domain 4 — *Prompt Engineering & Structured Output* (20% exam weight, Tasks 4.1–4.6) and Domain 5 — *Context Management & Reliability* (15% exam weight, Tasks 5.1–5.6). Together: **35% of the exam** (60 items, 120 minutes, passing scaled score 720/1000).  
> **Source policy:** Every API field name, limit, multiplier, and error rule below is verified against official Anthropic documentation (`platform.claude.com`, `anthropic.com`, `github.com/anthropics`) and the official [CCAR-F Exam Guide v1.2 PDF](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

---

## Executive Summary & Critical Exam-vs-API Divergences

Late-2026 Claude API contracts diverged significantly from older 2024–2025 tutorials — and in two places even diverge from legacy phrasing retained in the CCAR-F Exam Guide v1.2:

1. **Forced tool choice (`tool_choice: "any"` / `tool`) now returns HTTP 400 on frontier models.** While CCAR-F Exam Guide v1.2 Task 4.3 still frames `tool_use` with `tool_choice: "any"` / `{"type": "tool", "name": "..."}` as the canonical extraction pattern, Claude Fable 5.2, Mythos 5.2, Opus 5.5, Sonnet 5.5, Fable 5.1, and Mythos 5.1 **reject `any` and `tool` with HTTP 400** ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)). Use `output_config.format` (`type: "json_schema"`) for response JSON and `tool_choice: "auto"` + `strict: true` for tool calls.
2. **Manual extended thinking (`thinking: {type: "enabled", budget_tokens}`) returns HTTP 400 on Claude 4.7+.** It is deprecated on 4.6 and rejected on 4.7, 4.8, 5.x, and 5.5 ([Extended thinking migration](https://platform.claude.com/docs/en/build-with-claude/extended-thinking/migration); [Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration)). Adaptive thinking (`thinking: {type: "adaptive"}`, default-on for most current models) paired with `output_config.effort` (`low` | `medium` | `high` | `xhigh` | `max`) is the standard; interleaved thinking is built in with no beta header.
3. **Structured outputs and Citations are mutually exclusive (HTTP 400).** Enabling `citations: {enabled: true}` on `document` or `search_result` blocks alongside `output_config.format` returns a 400 error ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations)). Use Anthropic's documented line-by-line `field: value` prompting workaround when you need both structured extraction and verifiable source pointers.
4. **Assistant message prefilling is dead on Claude 4.6+.** Sending a trailing `assistant` message returns HTTP 400 (`This model does not support assistant message prefill`), and `temperature`/`top_p`/`top_k` are rejected with thinking under `anthropic-version: 2026-10-21` ([Sonnet 5.5 migration guide](https://platform.claude.com/docs/en/models/sonnet-5-5/migration-guide); [Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration)).
5. **Prompt caching got dramatically cheaper and easier, with subtle billing traps.** Minimum cacheable length dropped to **512 tokens** on all 5.x/5.5 models; cache reads dropped to **0.025×** (Fable/Mythos 5.1–5.2) and **0.05×** (Opus 5.5, Sonnet 5.5) ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)). Top-level automatic caching is now supported (except on Bedrock `bedrock-runtime`), alongside `diagnostics.previous_message_id` for pinpointing prefix divergence ([Cache diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics)).
6. **Two server-side compaction betas exist — and `usage.iterations` is required for accurate billing.** On-demand compaction (`compact-2026-09-04`) is now preferred over threshold compaction (`compact-2026-01-12`). Top-level `usage.input_tokens` and `usage.output_tokens` **exclude** compaction iterations ([Compaction overview](https://platform.claude.com/docs/en/build-with-claude/compaction); [Compaction at a token threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold)).
7. **Newer tokenizer on Claude 4.7+ produces ~30% more tokens for the same text.** Always budget context thresholds and cost estimates with `/v1/messages/count_tokens` rather than legacy heuristics ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing)).

---

## Reference Baseline: Late-2026 Active Model Specs, Pricing & Thresholds

All prices are USD per million tokens (MTok) on the first-party Claude API (`inference_geo: "global"`). Batch API gives **50% off** input and output and stacks with prompt caching multipliers. US-only residency (`inference_geo: "us"` on 4.6+) adds a **1.1×** multiplier across all token categories ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Models overview](https://platform.claude.com/docs/en/models/overview); [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).

| Model ID | Context / Max Out | Default Effort | Base In / Out | 5m Write (1.25×) | 1h Write (2×) | Cache Read (mult.) | Batch In / Out (0.5×) | Min Cacheable Tokens |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `claude-fable-5-2` *(latest, Nov 2026)* | 1M / 128K | `high` | $8 / $40 | $10 | $16 | $0.20 (**0.025×**) | $4 / $20 | **512** |
| `claude-mythos-5-2` *(limited avail.)* | 1M / 128K | `high` | $8 / $40 | $10 | $16 | $0.20 (**0.025×**) | $4 / $20 | **512** |
| `claude-fable-5-1` / `mythos-5-1` | 1M / 128K | `high` | $10 / $50 | $12.50 | $20 | $0.25 (**0.025×**) | $5 / $25 | **512** |
| `claude-fable-5` / `mythos-5` | 1M / 128K | `high` | $10 / $50 | $12.50 | $20 | $1.00 (0.1×) | $5 / $25 | **512** |
| `claude-opus-5-5` *(default workhorse)* | 1M / 128K | `medium` | $4 / $20 | $5 | $8 | $0.20 (**0.05×**) | $2 / $10 | **512** |
| `claude-opus-5` | 1M / 128K | `high` | $5 / $25 | $6.25 | $10 | $0.50 (0.1×) | $2.50 / $12.50 | **512** |
| `claude-opus-4-8` | 1M / 128K | `high` | $5 / $25 | $6.25 | $10 | $0.50 (0.1×) | $2.50 / $12.50 | 1,024 |
| `claude-opus-4-7` | 1M / 128K | `high` | $5 / $25 | $6.25 | $10 | $0.50 (0.1×) | $2.50 / $12.50 | 2,048 |
| `claude-opus-4-6` | 1M / 128K | `high` | $5 / $25 | $6.25 | $10 | $0.50 (0.1×) | $2.50 / $12.50 | 4,096 |
| `claude-opus-4-5` *(deprecated)* | 200K / — | `high` | $5 / $25 | $6.25 | $10 | $0.50 (0.1×) | $2.50 / $12.50 | 4,096 |
| `claude-sonnet-5-5` | 1M / 128K | `high` | $2 / $10 | $2.50 | $4 | $0.10 (**0.05×**) | $1 / $5 | **512** |
| `claude-sonnet-5` | 1M / 128K | `high` | $2 / $10 | $2.50 | $4 | $0.20 (0.1×) | $1 / $5 | 1,024 |
| `claude-sonnet-4-6` | 1M / 128K | `high` | $3 / $15 | $3.75 | $6 | $0.30 (0.1×) | $1.50 / $7.50 | 1,024 |
| `claude-haiku-5-5` *(≤100K prompt)* | 1M / 128K | `medium` | $0.10 / $0.50 | $0.125 | $0.20 | $0.01 (0.1×) | $0.05 / $0.25 | **512** |
| `claude-haiku-5-5` *(>100K prompt)* | 1M / 128K | `medium` | $0.50 / $2.50 | $0.625 | $1.00 | $0.05 (0.1×) | $0.25 / $1.25 | **512** |
| `claude-haiku-4-5` | 200K / — | — | $1 / $5 | $1.25 | $2 | $0.10 (0.1×) | $0.50 / $2.50 | 4,096 |

**Additional pricing nuances:**
- **1M context standard pricing:** All 4.6+ models with a 1M context window bill full 1M requests at standard per-token rates with no beta header — **except `claude-haiku-5-5`**, where prompts exceeding 100,000 total input tokens (counting cache reads + cache writes + uncached input) jump 5× across that entire request ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)).
- **Fast mode (`speed: "fast"`):** Up to 2.5× output tokens/s at 2× standard token prices (e.g., Opus 5.5 $8/$40, Fable 5.2 $16/$80). Stacks with caching/data residency; **incompatible with Batch API** and invalidates system + message caches when toggled ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).
- **Tokenizer shift:** Claude 4.7+ and Mythos Preview produce **~30% more tokens** for identical text vs Sonnet 4.6 and earlier ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing)).
- **Hidden tool-use system prompt overhead:** Adding ≥1 tool injects 286–804 extra input tokens depending on model and `tool_choice` (e.g., Opus/Sonnet/Haiku 5.5 `auto`/`none` = 286 tokens; Haiku 5.5 `any`/`tool` = 406 tokens) ([Pricing](https://platform.claude.com/docs/en/about-claude/pricing)).
- **Dateless IDs are pinned:** Since 4.6, every Claude API model ID (e.g., `claude-opus-5-5`) is a pinned snapshot ([Models overview](https://platform.claude.com/docs/en/models/overview)).

---

## Part I — Domain 4: Prompt Engineering & Structured Output (20%)

### Exam Blueprint Map (CCAR-F v1.2)

| Task | Official Statement | Core API & Engineering Primitives |
| :--- | :--- | :--- |
| **4.1** | Design prompts with explicit criteria to improve precision and reduce false positives | Report-vs-skip criteria, severity examples, XML delineation, disabling noisy categories |
| **4.2** | Apply few-shot prompting to improve output consistency and quality | 2–4 (up to 3–5) diverse canonical `<example>` blocks covering edge cases & format variation |
| **4.3** | Enforce structured output using tool use and JSON schemas | `output_config.format` (`json_schema`), `strict: true` tools, nullable fields, `"unclear"`/`"other"`+detail enums |
| **4.4** | Implement validation, retry, and feedback loops for extraction quality | Retry-with-error-feedback, semantic vs syntax errors, unretryable absent info, `detected_pattern` |
| **4.5** | Design efficient batch processing strategies | Message Batches API (50% off, 24h window, `custom_id`), SLA scheduling, selective retry |
| **4.6** | Design multi-instance and multi-pass review architectures | Fresh-instance cross-review, per-file local + cross-file integration passes, evaluator-optimizer |

Source: [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

---

### 4.1 Explicit Criteria, XML Structure, Few-Shot Examples & Hallucination Prevention (Tasks 4.1, 4.2)

#### Explicit Categorical Criteria Over Vague Instructions
- Vague guidance (*"check that comments are accurate"*, *"be conservative"*, *"only report high-confidence findings"*) fails to suppress false positives; high false-positive categories destroy developer trust even in accurate categories ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- Replace with **binary report-vs-skip rules** (e.g., *"flag comments only when claimed behavior contradicts actual code behavior"*; skip minor style/local patterns), concrete severity definitions anchored with code examples, and temporarily disable high-noise categories while tuning their prompts.
- Aim for the **"right altitude"** in system prompts: avoid both brittle hardcoded `if-else` trees and vague abstractions that assume unstated context. Start minimal, measure failures on evals, then add targeted rules and examples ([Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)).

#### XML Tagging
- Separate distinct prompt components using descriptive, consistent XML tags such as `<instructions>`, `<context>`, `<contract>`, `<examples>`, `<example>`, `<sample_input>`, `<ideal_output>`, and `<formatting>` ([Use XML tags](https://console.anthropic.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags)).
- Nest tags hierarchically (`<examples><example>...</example></examples>`) and reference them by exact tag name in instructions (*"Using the policy in `<policy>` tags..."*). There are no magic canonical tag names — semantic clarity and consistency drive parsing accuracy.

#### Few-Shot / Multishot Prompting
- Anthropic's API docs recommend **3–5 diverse, relevant examples** wrapped in `<example>` tags inside `<examples>` ([Multishot prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting)); CCAR-F Task 4.2 specifically emphasizes **2–4 targeted examples** for ambiguous scenarios showing *why* one choice beat plausible alternatives (e.g., tool choice ambiguity, branch-level coverage gaps, acceptable code patterns vs real bugs, inline citations vs bibliographies).
- **Modern model warning:** Claude 4.x/5.x models attend closely to *every* detail inside examples — unintended artifacts in an example get copied faithfully ([Prompt engineering best practices](https://claude.com/blog/best-practices-for-prompt-engineering)). Curate canonical examples rather than stuffing a laundry list of edge cases ([Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)).
- **With prompt caching:** When caching is enabled, putting 20+ diverse high-quality examples in the cached static prefix becomes economically cheap ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).
- **Tool-level examples:** For tools specifically, pass `input_examples` (optional array of example input objects on the tool definition) alongside `input_schema` ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)).

#### Preventing Hallucination & Fabrication of Missing Data
Official mitigations from [Reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations):
1. **Explicit permission to say "I don't know" / return `null`:** State directly that uncertainty or missing values must yield `null`, `"unknown"`, or `"unclear"` rather than inference.
2. **Nullable schema fields + extensible enums:** Never mark fields that may be absent from source documents as non-null required strings — the model will fabricate data to satisfy the schema. Use `["string", "null"]` (or `anyOf` with `null`), `"unclear"` enum variants for ambiguous cases, and `"other"` + a separate `*_detail` string field for extensible categories ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
3. **Quote-first grounding for long documents (>20K tokens):** Extract word-for-word quotes first (returning `"No relevant quotes found."` if absent), then analyze strictly from those numbered quotes.
4. **External knowledge restriction:** Explicitly forbid using general/world knowledge outside provided documents.
5. **Post-claim verification / retraction:** Ask Claude to attach a supporting quote per claim and retract any claim lacking one.
6. **Best-of-N / iterative refinement:** Compare outputs across independent runs (inconsistencies signal hallucination) or run verification passes.

---

### 4.2 Adaptive Thinking, Legacy Extended Thinking, Effort & Interleaving

#### Configuration Modes (`thinking` parameter)

| `thinking.type` | Status (Late 2026) | Other Fields | Behavior |
| :--- | :--- | :--- | :--- |
| `"adaptive"` | **Recommended default** | `display`, `block_binding`* | Model decides whether and how deeply to think per request and between tool calls. Default-on on 5.x/5.5/Fable/Mythos. |
| `"disabled"` | Restricted | None | No thinking. **HTTP 400** on Fable 5–5.2, Mythos 5–5.2, Opus 5.5, Sonnet 5.5, and at `xhigh`/`max` on Opus 5 & Haiku 5.5. |
| `"between_tools"` | **Sonnet 5.5 only** | None | No up-front thinking; progress updates return as text. Works at `low`/`medium`/`high` only (**HTTP 400** at `xhigh`/`max` or on any other model). |
| `"enabled"` | **Legacy / Deprecated** | `budget_tokens` (required, min `1024`), `display`, `block_binding`* | Manual token budget. Deprecated on 4.6; **HTTP 400 on all Claude 4.7+ models**. Only mode on 4.5. |

*\*`block_binding` requires beta header `thinking-binding-controls-2026-08-01`.* Sources: [Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration); [Extended thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking); [Errors](https://platform.claude.com/docs/en/api/errors).

#### Per-Model Thinking Compatibility Matrix

| Model(s) | Omitting `thinking` | `"adaptive"` | `"disabled"` | `"enabled"` | Default `display` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Fable 5.2 / 5.1 / 5, Mythos 5.2 / 5.1 / 5, Opus 5.5 | Adaptive (on) | Adaptive | **400 error** | **400 error** | `"omitted"` |
| Sonnet 5.5 | Adaptive (on) | Adaptive | **400 error** (`between_tools` OK ≤`high`) | **400 error** | `"omitted"` |
| Haiku 5.5, Opus 5 | Adaptive (on) | Adaptive | Off ≤`high`; **400** at `xhigh`/`max` | **400 error** | `"omitted"` |
| Sonnet 5 | Adaptive (on) | Adaptive | Off | **400 error** | `"omitted"` |
| Opus 4.8, Opus 4.7 | Off | Adaptive | Off | **400 error** | `"omitted"` |
| Opus 4.6, Sonnet 4.6 | Off | Adaptive | Off | Extended (deprecated) | `"summarized"` |
| Opus 4.5, Haiku 4.5, Sonnet 4.5 | Off | **400 error** | Off | Extended | `"summarized"` |

Source: [Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration); [Troubleshooting thinking](https://platform.claude.com/docs/en/build-with-claude/thinking-troubleshooting). Tip: check `capabilities.thinking.types` dynamically via the Models API.

#### `output_config.effort` Levels
Effort is a **behavioral signal, not a hard token cap** — it scales thinking, tool call count/verbosity, *and* response work (though not strictly visible reply length on Opus 5 / Fable 5.2; prompt for length) ([Effort](https://platform.claude.com/docs/en/build-with-claude/effort)):
- `low` — fastest/cheapest; chat, routing, simple subagents (may skip checks in long agent prompts).
- `medium` — balanced default on **Opus 5.5** and **Haiku 5.5**.
- `high` — default on **all other effort-capable models** (Fable 5.x, Opus 5/4.8/4.7/4.6, Sonnet 5.5/5/4.6).
- `xhigh` — long-horizon coding/agentic runs (30+ min, millions of tokens). Available on **4.7+** only (NOT Opus 4.6 / Sonnet 4.6 / Mythos Preview).
- `max` — unconstrained ceiling (limited only by `max_tokens`); can cause overthinking on simple structured-output tasks. Available on 4.6+ and Mythos Preview.

#### `display`, Billing & Signatures
- `"omitted"` (default on 4.7+/5.x/5.5): returns empty `thinking` text + encrypted `signature` (lower streaming TTFT). **Does NOT change billing** ([Thinking pricing](https://platform.claude.com/docs/en/build-with-claude/thinking/pricing)).
- `"summarized"` (default on 4.6 and earlier): readable summary text + `signature`. Raw internal thinking is never exposed.
- `"updates"` (beta header `thinking-display-updates-2026-08-18`): empty reasoning blocks, summarized progress updates.
- **Billing:** `usage.output_tokens` includes **full** hidden thinking tokens (`usage.output_tokens_details.thinking_tokens` reports the breakdown in the final `message_delta` event when streaming). Kept prior-turn thinking blocks count toward the context window and are billed as **input tokens at full thinking length** (even when `display: "omitted"`) ([Thinking context & caching](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/context-and-caching); [Thinking pricing](https://platform.claude.com/docs/en/build-with-claude/thinking/pricing)).
- **Hard cap:** Always leave large `max_tokens` headroom at `high`/`xhigh`/`max` — thinking counts toward `max_tokens`. On manual extended mode, `budget_tokens < max_tokens` *unless* interleaved thinking is enabled (where the budget spans the full assistant turn).
- **Sampling params:** `temperature`, `top_p`, and `top_k` are **not accepted** in `anthropic-version: 2026-10-21` with thinking ([Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration)).

#### Interleaved Thinking with Tool Calls
- **Adaptive mode:** Interleaved thinking is **automatic** on every adaptive-capable model — delete legacy `interleaved-thinking-2025-05-14` beta header! Works for both client and server tools ([Interleaved thinking](https://platform.claude.com/docs/en/build-with-claude/thinking/interleaved); [Migration](https://platform.claude.com/docs/en/build-with-claude/extended-thinking/migration)).
- **Manual extended mode (legacy):** Required `interleaved-thinking-2025-05-14` beta on Sonnet 4.6 (deprecated), Opus 4.5, Sonnet 4.5, Haiku 4.5 (Opus 4.6 only interleaved in adaptive mode).
- **Echo rule:** Always pass assistant `thinking` blocks back unmodified (with `signature`) in multi-turn tool loops. Note that adaptive thinking *can* skip thinking on a turn or final response — don't assert `content[0].type === "thinking"`.

---

### 4.3 Structured Outputs: Native JSON Schema vs Strict Tool Use vs Legacy Forced `tool_use` (Task 4.3)

#### Choosing the Right Mechanism

| Mechanism | Request Field | Guarantees | Model / Compatibility Notes |
| :--- | :--- | :--- | :--- |
| **Native JSON outputs (GA)** | `output_config: { format: { type: "json_schema", schema: {...} } }` | Valid JSON matching schema in `text` block (when `stop_reason == "end_turn"`). Thinking stays unconstrained. | **All models.** No beta header. Replaces deprecated `output_format` (requires `structured-outputs-2025-11-13` beta if sent; Python SDK v1+ raises `TypeError` on dict `output_format={...}`, though `parse(..., output_format=PydanticModel)` still maps to `output_config`). Incompatible with **citations (400)** and **prefill (400)** ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)). |
| **Strict tool use** | `tools: [{ ..., strict: true, input_schema: {...} }]` | Guaranteed schema-valid `tool_use.input` whenever Claude calls the tool (`stop_reason == "tool_use"`). | **All models.** Combinable with `output_config.format` in the same request ([Combine with strict tool use](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/combine-with-strict-tool-use)). |
| **Forced `tool_choice`** (`"any"` or `{"type": "tool", "name": "..."}`) | `tool_choice` | Forces Claude to emit a tool call (any tool or a named tool). | **HTTP 400 on Fable 5.2/5.1, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5!** Also **HTTP 400 with manual extended thinking** (`enabled`). On other adaptive models where accepted, forced calls **skip thinking** (no `thinking` block). Legacy CCAR-F Task 4.3 teaches `"any"`/`"tool"` conceptually — know both! ([Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools); [Thinking with tool use](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/tool-use)). |

*Note on hidden cost:* `output_config.format` injects a small additional system prompt explaining the format, slightly raising input tokens, and changing `output_config.format` **invalidates the prompt cache** for that thread ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).

#### JSON Schema Rules, Unsupported Keywords & Complexity Limits
Both `output_config.format` and `strict: true` compile your schema into a grammar with identical rules ([Schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules)):

- **Supported:** `object`, `array`, `string`, `integer`, `number`, `boolean`, `null`; `enum` & `const` (scalars only); `anyOf`, `allOf`; `$ref`, `$defs`, `definitions`; `default`; `required`; `additionalProperties: false`; string `format` (`date-time`, `time`, `date`, `duration`, `email`, `hostname`, `uri`, `ipv4`, `ipv6`, `uuid`); basic `pattern` regex (`^...$`, `*`, `+`, `?`, simple `{n,m}`, `[]`, `.`, `\d`, `\w`, `\s`, `(...)`); array `minItems` **only `0` or `1`**.
- **Unsupported (HTTP 400):** recursive schemas; `oneOf` (use `anyOf`); `not`; `anyOf` mixed with `type`/`properties` on the same object; conflicting `allOf` or 2+ `allOf` branches containing `$ref`/`anyOf`/`allOf`; complex types in `enum`; external `$ref`; numeric constraints (`minimum`, `maximum`, `multipleOf`); string length constraints (`minLength`, `maxLength`); array constraints beyond `minItems` 0/1; regex backreferences (`\1`), lookarounds (`(?=...)`), word boundaries (`\b`/`\B`), large `{n,m}`; `additionalProperties` anything other than `false`.
- **SDK note:** Python/TS helpers transform unsupported constraints automatically, whereas the **Java SDK rejects unsupported constraints locally** ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).
- **Arbitrary keys / maps workaround:** `dict` / `z.record()` sends empty `properties`, forcing Claude to return `{}`! Represent dynamic maps as `[{"key": "...", "value": "..."}]` arrays instead ([Schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules)).
- **Property ordering caveat:** Output emits **all `required` properties first** (in schema order), then optional properties (in schema order). Mark all properties `required` if exact output order matters.
- **Enum / const casing caveat:** An `enum` or `const` value can occasionally come back with **different capitalization with no error** — normalize or validate case-sensitively downstream ([Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)).

| Complexity Limit (combined across all strict schemas + `output_config.format` in 1 request) | Max |
| :--- | :--- |
| Strict tools (`strict: true`) per request | **20** (non-strict tools don't count) |
| Optional parameters (not in `required`) | **24** |
| Union-type parameters (`anyOf` or `"type": ["string", "null"]`) | **16** *(exponential grammar cost!)* |
| Compilation timeout | **180 seconds** (or internal compiled size limit → 400 `Schema is too complex for compilation.`) |
| Grammar cache TTL | **24 hours** from last use (invalidated by schema change or tool-set change when combined; `name`/`description` edits do NOT invalidate) |

Source: [Schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules).

---

### 4.4 Validation, Retry Loops & Handling Non-Success `stop_reason` Values (Task 4.4)

#### Stop Reasons — Complete Contract
Check `stop_reason` **before** calling `JSON.parse()` or consuming tool input — parse JSON only on `"end_turn"`, and strict tool input only on `"tool_use"` ([Troubleshooting structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting); [Stop reasons](https://platform.claude.com/docs/en/api/handling-stop-reasons)):

| `stop_reason` | Trigger | Action |
| :--- | :--- | :--- |
| `"end_turn"` | Natural completion | Safe to parse `output_config.format` JSON. |
| `"tool_use"` | Tool call requested | Execute client tool & return `tool_result`. Safe to consume `strict: true` input. |
| `"max_tokens"` | Hit `max_tokens` (thinking + output combined!) | Output truncated & may violate schema. Retry with higher `max_tokens` (watch thinking consumption!). |
| `"stop_sequence"` | Custom `stop_sequences` matched | Inspect `stop_sequence`. |
| `"pause_turn"` | Server-tool loop hit iteration cap (default 10) | Pass assistant content back as-is in next request to continue. |
| `"model_context_window_exceeded"` | Generation hit context ceiling (4.5+ native; older via `model-context-window-exceeded-2025-08-26`) | Treat as truncated; compact/trim context and retry. |
| `"refusal"` | Safety/policy classifier intervened (**HTTP 200**, NOT an error!) | Discard any partial output; branch on `stop_reason`/`stop_details.type` (never on `content` or inner nullable fields). Optionally route to fallback model. |

#### `stop_details` on Refusals
On `"refusal"`, `stop_details` has `{type: "refusal", category, explanation}` (`category` and `explanation` can legitimately be `null`; `explanation` is unstable — display, don't parse) ([Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)):

| `category` | Policy Scope | Billed Before Any Output? |
| :--- | :--- | :--- |
| `"cyber"` | Cyber harm; on Fable/Mythos 5.2 & Opus 5.5 includes breaking widely used deployed crypto (even legacy) | **No** |
| `"bio"` | Biological harm / dangerous lab methods | Yes |
| `"frontier_llm"` | Competing AI model development | Yes |
| `"reasoning_extraction"` | Requesting raw internal reasoning text (use adaptive thinking instead) | Yes |
| `"general_harms"` | Other usage-policy area | **No** |

*Critical caveat:* Under `"refusal"`, the refusal message **takes precedence over schema constraints**, so output may not match your schema ([Troubleshooting structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting)).

#### Syntax vs Semantic Errors & Retry-with-Error-Feedback
- **Schema/syntax errors** (invalid JSON, missing required key, wrong primitive type) are eliminated by `output_config.format` / `strict: true` — **except** on `"max_tokens"`, `"refusal"`, or enum casing drift.
- **Semantic errors** (line items don't sum to total, values swapped between fields, inconsistent dates, unsupported claims) are **NOT** prevented by strict JSON schemas!
- **Design for self-checking & observability:**
  - Include paired reconciliation fields: `calculated_total` alongside `stated_total`, plus `conflict_detected: boolean` ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
  - Include `detected_pattern` on code-review findings to systematically analyze dismissal / false-positive clusters.
- **Retry-with-error-feedback loop:** When Pydantic/business-rule validation fails, send a follow-up request containing: (1) the original source document, (2) the failed extraction, and (3) the exact validation error message(s) (with a hard max retry count).
- **When NOT to retry:** If the required data is **genuinely absent from the source document** (e.g., lives in an unprovided external doc), retrying only wastes tokens or pushes the model to hallucinate — classify as missing/`null` and stop or route for retrieval/escalation.

---

### 4.5 Message Batches API (Task 4.5)

Endpoints: `POST /v1/messages/batches`, `GET /v1/messages/batches/{id}`, `GET /v1/messages/batches/{id}/results` (`.jsonl`), `POST .../cancel`, `DELETE`, `GET /v1/messages/batches` (list) ([Batches API Reference](https://platform.claude.com/docs/en/api/http/messages/batches?version=2026-10-21); [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)).

| Dimension | Specification |
| :--- | :--- |
| **Discount** | **50% off** input, output, and special tokens (stacks with prompt caching!) |
| **Size limits** | **100,000** requests **or 256 MB**, whichever hits first |
| **Processing window** | Up to **24 hours** (expires at 24h; *most* finish <1h, **no guaranteed latency SLA**) |
| **Result retention** | **29 days** after creation (batch metadata remains visible afterward) |
| **Workspace scope** | Scoped to a single Console Workspace; concurrent bursts may slightly overshoot spend limits |
| **`custom_id`** | Unique per batch, `^[a-zA-Z0-9_-]{1,64}$`. **REQUIRED for correlation — `.jsonl` results arrive out of order!** |
| **Batch statuses** | `in_progress` → `canceling` → `ended` (`request_counts` stay zeroed in non-processing buckets until `ended`) |
| **Per-item result `type`** | `succeeded` (full `Message`), `errored` (API error), `canceled`, `expired` |
| **Rate limits (all models shared)** | Start: 1,000 RPM / 200,000 queued; Build: 2,000 RPM / 300,000 queued; Scale: 4,000 RPM / 500,000 queued (max 100k/batch on all) ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits)) |

**Explicitly incompatible parameters (validation error if included):**
- `stream: true` (results come back as `.jsonl`, not SSE)
- `speed` (fast mode)
- `fallbacks` (server-side fallback — retry refused items explicitly instead)
- `max_tokens: 0` (cache pre-warming rejected; ephemeral cache would likely expire before follow-ups run)
- Async tools (`status` on `tool_result` + `wait_20261101`)
- **Multi-turn tool calling inside a single batch request** (cannot pause mid-batch, run client tool, return result — each turn requires a separate submission round).

**Best practices:**
- **Prompt caching in batches:** Supported and stacks discounts! Typical observed hit rates are **30%–98%** (best-effort due to async concurrent routing). Prefer **`ttl: "1h"`** when batches take >5 minutes ([Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing)).
- **SLA submission math:** If total turnaround SLA is 30h and each batch can take up to 24h, submit every **4–6 hours** (leaving buffer for retries of `errored`/`expired` items).
- **Pre-validate prompts on a small synchronous sample first** to maximize first-pass quality before submitting 100K requests.
- **Selective retry by `custom_id`:** Never resubmit the entire batch — resubmit only failed/expired `custom_id` items with targeted fixes (e.g., chunking oversized docs, raising `max_tokens`).
- **Workload split:** Synchronous API for blocking pre-merge checks, live support, multi-turn tool loops; Batch API for overnight reports, nightly test generation, weekly audits, bulk structured extraction.

---

### 4.6 Multi-Pass, Generator-Evaluator & Cross-Instance Review Architectures (Task 4.6)

- **Why self-review fails:** A single session retains its own generation reasoning context, anchoring it to prior assumptions and making it unlikely to catch subtle bugs — even with explicit "double-check" prompts or higher thinking effort ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Cross-instance independent review:** Spawn a **fresh Claude instance** (clean context, no generator reasoning trace) to evaluate code or artifacts against explicit rubrics (`PASS` / `NEEDS_IMPROVEMENT` / `FAIL` + actionable feedback) ([Evaluator-optimizer cookbook](https://platform.claude.com/cookbook/patterns-agents-evaluator-optimizer); [Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)).
- **Multi-pass decomposition for large PRs/reviews:** Split into (1) **focused per-file local passes** (bugs, security, local invariants without attention dilution) plus (2) **separate cross-file integration passes** (data flow, interface mismatches, contradictory edits), optionally followed by a verification pass outputting calibrated per-finding confidence.
- **Guard against oscillation:** Generator-verifier loops stall when evaluation is as hard as generation or feedback can't be resolved. Always enforce a **max iteration cap + fallback** (escalate to human or return best attempt with caveats) ([Multi-agent coordination patterns](https://claude.com/blog/multi-agent-coordination-patterns)).

---

## Part II — Domain 5: Context Management & Reliability (15%)

### Exam Blueprint Map (CCAR-F v1.2)

| Task | Official Statement | Core API & Engineering Primitives |
| :--- | :--- | :--- |
| **5.1** | Manage conversation context to preserve critical information across long interactions | Persistent "case facts" block, tool-output trimming, position-aware ordering, compaction, caching |
| **5.2** | Design effective escalation and ambiguity resolution patterns | Explicit request = immediate escalate; policy gaps; no progress; multi-match identifier prompt |
| **5.3** | Implement error propagation strategies across multi-agent systems | Structured error context, access failure vs valid empty result, local transient retry, coverage gaps |
| **5.4** | Manage context effectively in large codebase exploration | Subagent isolation, scratchpad files, phase summaries, crash-recovery manifests, `/compact` |
| **5.5** | Design human review workflows and confidence calibration | Segment-level accuracy, field-level confidence calibration, stratified random sampling |
| **5.6** | Preserve information provenance and handle uncertainty in multi-source synthesis | Citations API, claim-source mappings, conflict annotation, temporal dates, format-matched output |

Source: [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf).

---

### 5.1 Prompt Caching: Mechanics, Prefix Ordering, TTLs & Invalidation

#### The One Invariant
**Prompt caching is a byte-exact prefix match** hashed cumulatively in strict render order: **`tools` → `system` → `messages`** ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching); [Anthropic claude-api skill](https://github.com/anthropics/skills/blob/main/skills/claude-api/shared/prompt-caching.md?plain=1)). A single changed byte at position *N* (a timestamp, reordered JSON key from Go/Swift map serialization, edited tool description) invalidates every breakpoint at positions ≥ *N*.

#### Automatic vs Explicit Breakpoints
- **Max 4 `cache_control` breakpoints per request.** Only supported type is `{"type": "ephemeral"}` (optional `"ttl": "5m" | "1h"`, default `"5m"`).
- **Automatic caching:** Set `cache_control: {"type": "ephemeral"}` at the **top level** of the request body; it consumes 1 of the 4 breakpoint slots and slides forward to the last cacheable block each turn.
  - **400 errors with automatic caching:** (a) all 4 slots already taken by explicit markers; (b) last block has explicit marker with a *different* TTL; (c) **Amazon Bedrock (`bedrock-runtime`)** does not support top-level `cache_control` (use explicit markers).
  - **When automatic is the wrong tool:** When prompts end in unique per-request content (RAG rows, timestamps, user query) — you pay the 1.25× write surcharge on bytes never re-read! Put an explicit marker at the end of the shared static prefix instead.
- **Eligible blocks:** `tools`, `system` text blocks, `messages.content` (`text`, `image`, `document`, `tool_use`, `tool_result`, `compaction`). **Not directly cacheable:** `thinking` blocks (cached implicitly inside earlier assistant turns before a later breakpoint), citation sub-blocks (cache the parent `document`), empty text blocks.

#### The 20-Block Lookback Window & TTL Rules
- **Writes happen ONLY at explicit/automatic breakpoints.** Lookback does *not* search for stable content — it searches backward at most **20 positions** (counting the breakpoint itself as position 1) for a **prior write** ([Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)).
- Consecutive `tool_use` blocks collapse to **1** position, and consecutive `tool_result` blocks collapse to **1** position on the Claude API (protecting parallel tool turns from blowing the window). If a turn adds ≥20 positions past the last write, add an intermediate breakpoint!
- **TTLs & break-even math:**
  - `5m` write: **1.25×** base input → saves money after **1 read** (vs uncached 1.0×: `1.25 + 0.1 = 1.35` vs `2.0` on 2 requests; even cheaper with 0.05×/0.025× reads!).
  - `1h` write: **2.0×** base input → saves money after **2 reads** (3 total requests: `2.0 + 0.2 = 2.2` vs `3.0`). Ideal for pauses >5 min (side-agents, human chat gaps, async batches).
  - **Clock trap:** TTL is measured from the **start of the request** that wrote/read the entry — *not* the end of the response! A 4-minute stream leaves only ~1 minute on a `5m` cache!
  - **Mixing TTLs rule:** **Longer TTL (`1h`) must appear BEFORE shorter TTL (`5m`).** Billing splits into `A` (last hit; a `5m` hit doesn't count if a later `1h` misses, and reading a `5m` entry refreshes it as `5m` even if you request `1h`!), `B` (last `1h` marker after `A`, billed at 2×), and `C` (last marker, `C − B` billed at 1.25×).
- **Pre-warming:** Send `max_tokens: 0` with an **explicit** breakpoint on the shared prefix (not on the `"warmup"` placeholder user message) using the exact same `thinking`/`effort` settings. Wait until the first response *starts* before firing parallel workers (cache entries become visible once the first response starts). *Not allowed in Batch API.*
- **Server tool auto-caching:** When a request has ≥1 `cache_control` marker and uses a server tool (web search/fetch, code exec), the API auto-inserts a **5-minute TTL** breakpoint on the server tool result (`ephemeral_5m_input_tokens` may appear even if all your markers say `1h`!) ([Tool use with prompt caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching)).

#### Full Cache Invalidation Matrix

| What Changes | Tools | System | Messages | Notes / Cache-Preserving Alternative |
| :--- | :---: | :---: | :---: | :--- |
| Tool definitions (`name`, `desc`, `schema`) | ✘ | ✘ | ✘ | Use **`defer_loading`** (tool search) or **`tool_addition`/`tool_removal`** (`inline-tools-2026-09-15` beta) |
| Top-level `system` text | ✓ | ✘ | ✘ | Append a **mid-conversation `role: "system"`** message at the end instead (unsupported on Sonnet 5) |
| Web search / Citations toggle | ✓ | ✘ | ✘ | Keep constant per conversation |
| `speed: "fast"` toggle | ✓ | ✘ | ✘ | Keep constant per conversation |
| `output_config.format` change | — | — | ✘ | Invalidates conversation thread cache |
| `tool_choice` / `disable_parallel_tool_use` | ✓ | ✓ | ✘ | Place breakpoint before variation point |
| Adding/removing images anywhere | ✓ | ✓ | ✘ | Keep image presence stable across prefix |
| `thinking.type` / `budget_tokens` | Model-dep. | Model-dep. | ✘ | Plan as full-cache miss; `display` change does **NOT** invalidate |
| Top-level `output_config.effort` | Model-dep.* | Model-dep.* | ✘ | Use **per-message `output_config.effort`** inside `role: "system"` where supported (Opus 5.5/5, Sonnet 5.5, Haiku 5.5, Fable 5.1/5.2) |
| Non-tool user msg w/ prior thinking | ✓ | ✓ | Model-dep. | Preserved on Opus 4.5+, Sonnet 4.6+, Haiku 5.5, all Fable/Mythos (✓); stripped on Haiku 4.5 / Sonnet 4.5 (✘) |
| JSON key reordering in `tool_use` | — | — | ✘ | Canonicalize JSON key order (watch Go/Swift maps!) |
| Editing earlier turns w/ preserved thinking | — | — | **400 / ✘** | Server-side context editing preserves validity; client edits can trigger 400 on preserved-thinking models! |

*\*Opus 5, Sonnet 5, Fable 5, Mythos 5 and earlier may also miss tools & system caches on top-level effort change.* Sources: [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching); [Thinking context & caching](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/context-and-caching); [Mid-conversation system messages](https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages).

#### Usage Accounting, Rate Limits & Cache Diagnostics
- **Total input tokens** = `cache_read_input_tokens + cache_creation_input_tokens + input_tokens` (`input_tokens` only counts tokens *after* the last breakpoint!). `cache_creation_input_tokens == ephemeral_5m_input_tokens + ephemeral_1h_input_tokens`.
- **Cache-aware ITPM rate limits:** `input_tokens` and `cache_creation_input_tokens` count toward ITPM; **`cache_read_input_tokens` do NOT count toward ITPM** ([Rate limits](https://platform.claude.com/docs/en/api/rate-limits)).
- **Cache isolation:** Never shared across organizations; also isolated **per Workspace** on Claude API, Claude Platform on AWS, and Microsoft Foundry (org-only on Bedrock/Google-managed GCP).
- **Cache diagnostics:** Pass `diagnostics: { previous_message_id: "msg_..." }` (or `null` on turn 1 to opt in) — API compares prompt fingerprints and returns `diagnostics.cache_miss_reason` pinpointing the exact divergence layer (model, tools, system, messages) ([Cache diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics)).

---

### 5.2 Context Window Management: Compaction, Context Editing, `count_tokens` & Anti-Bloat Patterns (Tasks 5.1, 5.4)

#### Why Context Degrades ("Context Rot" & "Lost in the Middle")
- Models recall information at the **beginning and end** of long inputs far more reliably than in the **middle**, and overall recall degrades as token count rises — known as **context rot** ([Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents); [CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)). Larger windows (1M) ≠ uniform recall!
- **Prompt caching does NOT free context window space** — it reduces cost/latency only; all three input token buckets still count toward the window ([Context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows)).

#### Server-Side Compaction (Beta) — On-Demand vs Threshold

| Feature | Compaction on Demand *(preferred)* | Threshold Compaction | Custom Client Summarizer |
| :--- | :--- | :--- | :--- |
| **Beta header & field** | `compact-2026-09-04`, top-level `compaction: {"type": "summarize"}` | `compact-2026-01-12`, `context_management.edits: [{"type": "compact_20260112", ...}]` | None (your code) |
| **Trigger** | Your app chooses when to send compaction call | Auto when `input_tokens` ≥ `trigger` (default **150,000**, min **50,000**) | Your code |
| **Keep recent turns verbatim** | Yes (native option) | Only via `pause_after_compaction: true` + manual reinsert | Yes |
| **Background execution** | Yes | No (blocks request crossing threshold) | Yes |
| **Preserved thinking safe?** | Yes (under documented rules) | No (strip thinking or `prefix_mismatch_behavior: "drop_block"`) | No |
| **Response shape** | Single signed `compaction` block (`stop_reason: "compaction"`) | `compaction` block + continued reply; API drops prior blocks on next turn | Plain message |

Sources: [Compaction overview](https://platform.claude.com/docs/en/build-with-claude/compaction); [Compaction on demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand); [Compaction at a token threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold).

**Critical compaction gotchas:**
1. **`usage.iterations` billing trap:** Top-level `usage.input_tokens`/`output_tokens` **omit** compaction iteration usage! Always sum over `usage.iterations` for accurate billing/auditing (re-applying an existing `compaction` block incurs no extra compaction charge).
2. **Custom `instructions` omit hidden thinking:** On Fable 5.2/5.1, Mythos 5.2/5.1, Opus 5.5, Sonnet 5.5, and Haiku 5.5, providing custom `instructions` (which *completely replaces* the default prompt) causes compaction to summarize from visible conversation only — keep the default prompt if earlier hidden thinking details matter.
3. **`max_tokens` caps the summary silently:** Too-low `max_tokens` can truncate or omit the summary with no error! With `pause_after_compaction: true`, check for the `compaction` block (and check `content == null` or `stop_reason == "refusal"`).
4. **System prompt cache protection:** Place an explicit `cache_control` breakpoint at the end of `system` so compaction only writes the new summary block instead of re-caching `system`.

#### Server-Side Context Editing (`context-management-2025-06-27` beta)
Your app retains the unmodified full history; edits apply server-side *before* reaching Claude, and never invalidate preserved thinking blocks ([Context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)):

| Strategy | Knobs & Defaults | Cache & Ordering Rules |
| :--- | :--- | :--- |
| **`clear_tool_uses_20250919`** | `trigger` (default 100K `input_tokens`, or `tool_uses`), `keep` (default `3` tool uses), `clear_at_least`, `exclude_tools`, `clear_tool_inputs` (default `false`). Never clears async `status: "running"` tool calls or their results! | Invalidates prefix cache when clearing triggers — set `clear_at_least` high enough to amortize cache rewrite cost. |
| **`clear_thinking_20251015`** | `keep`: `"all"` or `{"type": "thinking_turns", "value": N}` (default when strategy is *included* without `keep`: **`N = 1` on EVERY model**, overriding per-model keep-all defaults!). | **Must be listed FIRST** in `context_management.edits` when combined with tool clearing! Preserves cache while blocks are kept; invalidates from clear point when dropped. |

*Client-side SDK compaction* also exists in TypeScript and Ruby SDK `tool_runner`, though server-side compaction is generally preferred ([Context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing)). Note `compaction` (on-demand) cannot be combined with `context_management` on the same request ([Beta Messages API](https://platform.claude.com/docs/en/api/beta/messages/create)).

#### Token Counting API (`POST /v1/messages/count_tokens`)
- Supports `system`, `messages`, `tools`, `images`, `PDFs`, `thinking`, existing `compaction` blocks (does *not* trigger new compaction), and `context_management` previews (returns `original_input_tokens` vs `input_tokens`) ([Token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting)).
- Does **not** compile structured-output JSON schemas (fast estimate).
- **Returns `invalid_request_error` (400) for:** server tools (except `advisor`), the MCP connector, and `image`/`document` blocks with `url` or `file_id` sources (send base64 to count them). Remember counts are estimates.

#### Architectural Context-Bloat Mitigations (Tasks 5.1, 5.4)
- **Persistent "case facts" block:** Progressive summarization softens exact numbers, percentages, order IDs, dates, and stated expectations — extract transactional facts into a pinned structured block injected outside summarized history ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Trim verbose tool outputs** before accumulation (e.g., project 5 return-relevant fields instead of 40+ order fields) and prefer **programmatic tool calling** to filter intermediate tool data outside the window ([Manage tool context](https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context)).
- **Tool search (`defer_loading: true`):** Defers large toolsets (20–500 tools) out of the initial prefix (45% token savings measured with 500 tools), loading discovered tools inline as `tool_reference` blocks without invalidating the prefix cache ([Tool use with prompt caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching); [Optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)).
- **Position-aware ordering:** Put executive/key findings summaries at the **start**, explicit section headers throughout, and active constraints near the **end**.
- **Progressive disclosure & codebase exploration:** Let agents discover context incrementally via `memory_20250818` tool, scratchpad files, git commits/progress notes ([Effective harnesses](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents)), subagents returning compact structured summaries with metadata (dates, source paths) instead of raw dumps, phase summaries, crash-recovery **manifests**, and Claude Code's `/compact`.
- **Context-centric decomposition warning:** Splitting agents by *role* (planner/implementer/tester/reviewer) causes a "telephone game" and **3–10× token overhead**; split only where high-volume intermediate context can truly be isolated ([When to use multi-agent systems](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them)).

---

### 5.3 Citations API, Grounding & Provenance Tracking (Task 5.6)

#### Citations API Contract (`citations: {enabled: true}`)
Supported on **all active models**, prompt caching (cache the parent `document` block, never the citation sub-block), token counting, and Batch API ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations); [Search results](https://platform.claude.com/docs/en/build-with-claude/search-results)).

- **All-or-nothing rule:** Within a single request, citations must be enabled on **all** documents (or **all** `search_result` blocks) or **none** — mixing returns an error.
- **Citable vs non-citable:** Only `source` content is citable; `title` (max 500 chars) and `context` (store metadata/dates/JSON here) are passed to the model *without* being citable. Images (including scanned PDFs with no text layer) **cannot** be cited.
- **Billing win:** `cited_text` does **NOT count toward output tokens** (nor input tokens on subsequent turns for `content_block_location` / `search_result_location`) ([Messages API](https://platform.claude.com/docs/en/api/messages/create)).

| Source Type | Chunking | Citation `type` | Location Fields & Indexing |
| :--- | :--- | :--- | :--- |
| Plain text (`type: "text"` / `.txt`/`.md`/`.csv`) | Sentence | `char_location` | `document_index` (0-based), `start_char_index` (0-based), `end_char_index` (exclusive) |
| PDF (`base64`, `url`, `file_id`) | Sentence (text layer only) | `page_location` | `document_index` (0-based), `start_page_number` (1-based), `end_page_number` (exclusive) |
| Custom content (`type: "content"`) | None (each block = min unit) | `content_block_location` | `document_index` (0-based), `start_block_index` (0-based), `end_block_index` (exclusive) |
| Search result (`type: "search_result"`) | None (each text block = min unit) | `search_result_location` | `search_result_index` (0-based), `source`, `title`, `start_block_index`, `end_block_index` (excl.) |
| Web search server tool | Automatic | `web_search_result_location` | `url`, `title`, `encrypted_index`, `cited_text` |

- **Streaming:** Arrives as `content_block_delta` with `delta.type: "citations_delta"` attaching one citation object at a time to the current text block.
- **400 incompatibility workaround (Structured Data + Citations):** Because `citations` + `output_config.format` returns HTTP 400 (and prompting "return only JSON" drops citations), prompt Claude to emit **one line per field as `field: value`** citing each line, then reconstruct the JSON object in code by concatenating text deltas per line and attaching each block's `citations` array — verifying each field has both a value and ≥1 citation ([Citations](https://platform.claude.com/docs/en/build-with-claude/citations)).

#### Multi-Source Synthesis, Conflicts & Temporal Validity (Task 5.6)
- Require subagents to emit **structured claim–source mappings** (`claim`, `verbatim_excerpt`, `source_url`/`doc_name`, `publication_or_collection_date`, `methodological_context`) so attribution is never lost during compression.
- **Conflict handling:** Never arbitrarily pick one statistic when credible sources disagree — preserve **both** values with attribution, and structure outputs into explicit sections separating **well-established** from **contested** findings.
- **Temporal validity:** Require publication/collection dates so temporal shifts (e.g., 2024 vs 2026 metrics) aren't misread as contradictions.
- **Format-matched rendering:** Present financial metrics as tables, narrative news as prose, and technical findings as structured lists rather than flattening everything into uniform prose.

---

### 5.4 Error Propagation, Escalation, Confidence Calibration & Evaluations (Tasks 5.2, 5.3, 5.5)

#### Escalation & Ambiguity Resolution (Task 5.2)
- **Valid escalation triggers:** (1) explicit human request (**honor immediately** without investigating first!), (2) **policy gaps/exceptions** (policy is silent/ambiguous, not merely "complex"), (3) inability to make meaningful progress. If a user is merely frustrated on a simple, solvable issue, acknowledge frustration and offer resolution — escalate if they reiterate.
- **Unreliable proxies:** **Sentiment** and **self-reported confidence scores** alone are poor proxies for actual complexity/risk ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Ambiguous lookups:** When a tool returns multiple customer/record matches, **ask for additional identifiers** rather than picking via heuristics. Include explicit escalation criteria + few-shot examples in the system prompt.

#### Multi-Agent Error Propagation & Coordination Reliability (Task 5.3)
- **Structured error envelope:** Return `{ failure_type, attempted_query, partial_results, retryable, alternative_approaches }` — never generic `"search unavailable"`.
- **Access failure ≠ valid empty result:** Distinguish timeouts/429s/5xx (retry or annotate gap) from successful queries that returned 0 rows.
- **Local recovery + graceful degradation:** Subagents retry transient failures locally and propagate only unrecoverable errors. Two classic anti-patterns: (a) **silently swallowing errors as empty success**, and (b) **aborting the entire workflow on one subagent failure**. Final synthesis must include **coverage annotations** highlighting supported vs gap areas.
- **Durable execution & race conditions:** Checkpoint state/manifests so long agents resume rather than restart ([Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system)). In multi-agent/multi-user settings, Anthropic's 2026 research documented race conditions where committing agents acted before reading pending messages (47–67% in-context despite 94–99% delivery); **deterministic platform guards** (blocking commit until inbox read) recovered 62–73% of failed episodes ([Worse Together](https://alignment.anthropic.com/2026/worse-together)). Always define first-class termination conditions (step budget, convergence threshold) to prevent reactive loops.

#### Confidence Calibration & Human Review Workflows (Task 5.5)
- **Aggregate accuracy hides segment failures:** A **97% overall accuracy** can conceal severe failure rates (e.g., 60%) on a rare document type or high-stakes field — validate **per document type and per field** before reducing human review ([CCAR-F Exam Guide v1.2](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)).
- **Calibrated routing:** Emit field-level confidence scores, **calibrate thresholds against labeled validation sets** (never trust raw self-reported numbers uncalibrated!), and route low-confidence or conflicting-source items to human reviewers.
- **Ongoing drift detection:** Continuously run **stratified random sampling** on *high-confidence automated* extractions to catch silent error rates and novel document patterns.

#### Evaluation Strategies (Anthropic Evals Playbook)
From [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) and [Define success criteria](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests):
- **Capability vs regression evals:** *Capability* evals start at low pass rates (hill to climb); *regression* evals stay near ~100% (catch backsliding).
- **Trial reliability metrics:** Report `pass@1` (single-shot), `pass@k` (≥1 of *k* succeeds — capability ceiling), and **`pass^k`** (all *k* succeed — production consistency!).
- **Three grader tiers:** (1) **Code-based** (fastest, deterministic, reproducible — exact match, schema, state checks); (2) **Model-based / LLM-as-judge** (scalable nuance — isolate one judge per rubric dimension, allow `"Unknown"`, **calibrate against human raters**!); (3) **Human / SME** (gold standard, spot-checks, inter-annotator agreement).
- **End-state grading > brittle turn-by-turn grading:** Check final state (and key state checkpoints) rather than enforcing one exact tool sequence; write unambiguous tasks where two domain experts agree on pass/fail. Start small immediately rather than waiting for hundreds of golden cases.

---

## Exam Traps & Anti-Patterns Table

| # | Trap / Anti-Pattern | Why It Fails | Correct Architecture / Late-2026 Reality |
| :--- | :--- | :--- | :--- |
| 1 | Using `tool_choice: "any"` or `"tool"` on Opus 5.5 / Sonnet 5.5 / Fable 5.2 | **HTTP 400 error** (and skips thinking on models that do allow it). | Use `output_config.format` (`json_schema`) for JSON responses, or `tool_choice: "auto"` + `strict: true` for tool calls. |
| 2 | Sending `thinking: {type: "enabled", budget_tokens: N}` to Claude 4.7+ | **HTTP 400 error** (deprecated on 4.6). | Use `thinking: {type: "adaptive"}` (or omit) + `output_config.effort`. Drop `interleaved-thinking-2025-05-14`. |
| 3 | Enabling `citations` AND `output_config.format` together | **HTTP 400 error** (incompatible interleaving vs JSON grammar). | Prompt line-by-line `field: value` with citations enabled, then parse lines in code. |
| 4 | Parsing structured JSON without checking `stop_reason` | `"max_tokens"` truncates JSON; `"refusal"` (HTTP 200!) overrides schema. | Parse JSON **only** on `"end_turn"`; strict tool inputs **only** on `"tool_use"`. Branch on `stop_reason == "refusal"`, not content. |
| 5 | Using `dict` / `z.record()` or `oneOf` / `minLength` / `minimum` in strict schemas | Empty `properties` forces `{}`; unsupported keywords return HTTP 400. | Use `[{"key","value"}]` arrays, `anyOf`, and enforce numeric/length bounds in code or prompts. |
| 6 | Treating `strict: true` / JSON Schema as eliminating *semantic* errors | Guarantees syntax/shape only — wrong totals or swapped fields still pass. | Add `calculated_total` vs `stated_total`, `conflict_detected`, and retry-with-error-feedback for fixable errors. |
| 7 | Retrying extraction when data is absent from source docs | Cannot invent missing info; encourages fabrication and wastes budget. | Allow `null`/`"unknown"` fields; skip retry when absence is confirmed. |
| 8 | Using trailing `assistant` prefill or `temperature`/`top_p` with thinking | **HTTP 400 error** on Claude 4.6+ (prefill) and `2026-10-21` (sampling + thinking). | Use `output_config.format`, system prompt instructions, and user-turn continuations. |
| 9 | Setting automatic caching (or `cache_control`) on a changing suffix (timestamp/query) | Lookback only matches *prior writes*; changing tail pays 1.25× write every call with 0 hits. | Place explicit `cache_control` at the end of the **static** prefix (`tools` → `system` → stable doc). |
| 10 | Putting a `5m` breakpoint before a `1h` breakpoint | Breaks TTL ordering rule and skips `5m` hit when later `1h` misses. | Longer TTL (`1h`) **always before** shorter TTL (`5m`). |
| 11 | Reading only `usage.input_tokens` / `output_tokens` with caching or compaction | Misses `cache_read`/`cache_creation` tokens and omits compaction iterations completely! | Total input = `read + creation + input_tokens`; compaction bill = **sum over `usage.iterations`**. |
| 12 | Adding `clear_thinking_20251015` without `keep` (or placing it *after* `clear_tool_uses`) | Silently overrides keep-all default to `thinking_turns: 1`! Wrong array order errors. | Place `clear_thinking_20251015` **first** in `edits` and set `keep` explicitly. |
| 13 | Assuming Batch API results preserve order, support streaming, or honor `max_tokens: 0` | `.jsonl` is unordered; `stream`, `speed`, `fallbacks`, `max_tokens: 0`, async tools all error. | Correlate strictly by `custom_id`; use `ttl: "1h"` caching; retry only failed/expired IDs. |
| 14 | Using progressive summarization for order IDs, dollar amounts, and dates | Compresses exact values into vague prose; "lost in the middle" drops middle facts. | Maintain a persistent, unsummarized **"case facts"** block + trim tool results + summaries at start. |
| 15 | Same-session self-review ("double-check your code") | Anchored to generation reasoning context; misses subtle bugs. | Use a fresh independent Claude instance + per-file local & cross-file integration passes. |
| 16 | Relying on 97% aggregate accuracy, raw confidence, or sentiment for escalation | Masks failing document/field segments; sentiment ≠ complexity. | Calibrate field-level thresholds on labeled sets, run stratified random sampling, escalate explicit human requests immediately. |
| 17 | Swallowing subagent failures as empty success (or aborting entire workflow) | Conflates timeout/access failure with "0 results found" or loses valid partial work. | Return structured error context (`failure_type`, `attempted_query`, `partial_results`, `alternatives`) + annotate coverage gaps. |
| 18 | Trusting `/v1/messages/count_tokens` with server tools, MCP, or URL/`file_id` docs | Returns HTTP 400 `invalid_request_error`. | Pass base64 for images/PDFs; read server-tool/MCP counts from response `usage`. |
| 19 | Assuming `output_format` still works bare or `Haiku 5.5` is flat-rate to 1M | `output_format` without beta header = HTTP 400; Haiku 5.5 >100K jumps **5×**. | Move to `output_config.format`; account for Haiku 5.5's 100K cliff (incl. cached tokens!). |

---

## Interactive Widget Ideas for Project Intercept

1. **Prompt Cache Prefix, Lookback & Invalidation Visualizer**
   - Drag-and-drop layered blocks (`tools` → `system` → `examples` → `messages` → `timestamp/query`), place up to 4 `cache_control` breakpoints (`5m` vs `1h`), toggle mutation events (edit tool desc, toggle citations, flip `tool_choice`, change top-level vs per-message `effort`, add 22 tool blocks to exceed the 20-block lookback window, put `5m` before `1h`).
   - Live outputs: exact hit/miss color-coding across `tools`/`system`/`messages`, `A`/`B`/`C` TTL billing zones, per-model cost comparison (0.025× Fable 5.2 vs 0.05× Opus 5.5 vs 0.1× Haiku 5.5), break-even read count, and simulated `diagnostics.cache_miss_reason` JSON!
2. **Context Window Compaction & Editing Simulator**
   - Step through a 30-turn agent loop with bloated 40-field tool outputs + hidden thinking blocks + 1.3× tokenizer delta toggle (4.6 vs 4.7+).
   - Toggle `compact-2026-09-04` (on-demand) vs `compact-2026-01-12` (threshold + `pause_after_compaction`) vs `clear_tool_uses_20250919` (`clear_at_least`, `exclude_tools`) vs `clear_thinking_20251015` (with visual warning if missing `keep` or wrong array order).
   - Live chart: effective context window, cache-write spikes, `usage.iterations` vs misleading top-level `usage` billing, and "lost in the middle" recall heatmap showing pinned "case facts" preservation.
3. **Structured Output Schema Validator & Validation-Retry Inspector**
   - Interactive JSON Schema playground enforcing the exact late-2026 Anthropic grammar subset: flags `oneOf`, `minimum`, `minLength`, `dict`/`z.record()`, `\b` regexes, >20 strict tools, >24 optional params, >16 union params.
   - Side-by-side output simulator showing `required`-before-optional reordering, enum casing drift, `stop_reason` state machine (`end_turn` vs `max_tokens` vs `refusal` + `stop_details`), and a semantic error retry-with-feedback stepper contrasting fixable (`stated_total != calculated_total`) vs unretryable (absent source data).
4. **Batch vs Real-Time SLA & Cost Calculator**
   - Inputs: volume (1–100,000), avg input/output tokens, model selector (incl. Haiku 5.5 100K cliff), cache hit rate slider (30%–98%), `5m` vs `1h` TTL, target SLA hours, estimated failure/retry rate.
   - Live outputs: stacked Batch (50%) + caching savings vs sync cost, recommended submission cadence (e.g., 4h batches for 30h SLA), validation guardrails flagging incompatible params (`stream`, `speed`, `fallbacks`, `max_tokens: 0`).
5. **Citation Provenance & Conflict Verifier**
   - Load 2–3 mock documents (plain text, PDF page chunks, custom content blocks) with conflicting dates/stats.
   - Toggle `output_config.format` to trigger the live HTTP 400 conflict explainer, then switch to Anthropic's `field: value` workaround to watch `char_location` / `page_location` / `content_block_location` spans highlight inline, flagging missing citations, `cited_text` token savings, and contested-vs-established synthesis cards.
6. **Model × Thinking × Tool-Choice Compatibility Matrix Explorer**
   - Pick any model (`fable-5-2` → `haiku-4-5`), `thinking.type`, `output_config.effort`, `tool_choice`, and `prefill` toggle → immediately predicts HTTP 200 vs HTTP 400 with the exact official error message and migration snippet (plus `display: "omitted"` vs `"summarized"` billing parity badge).

---

## Primary Sources Index

- [CCAR-F Exam Guide v1.2 (PDF, Dec 9, 2026)](https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1796944047/Claude+Certified+Architect+-+Foundations+Exam+Guide+%28v1.2%29.pdf)
- [Models overview](https://platform.claude.com/docs/en/models/overview) · [Pricing](https://platform.claude.com/docs/en/about-claude/pricing) · [Rate limits](https://platform.claude.com/docs/en/api/rate-limits) · [Errors](https://platform.claude.com/docs/en/api/errors)
- [Structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) · [Schema rules](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules) · [Troubleshooting](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/troubleshooting) · [Combine with strict tool use](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/combine-with-strict-tool-use) · [Define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)
- [Stop reasons and fallback](https://platform.claude.com/docs/en/api/handling-stop-reasons) · [Refusals and fallback](https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback)
- [Thinking overview](https://platform.claude.com/docs/en/build-with-claude/thinking) · [Thinking configuration](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/configuration) · [Thinking with tool use](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/tool-use) · [Interleaved thinking](https://platform.claude.com/docs/en/build-with-claude/thinking/interleaved) · [Thinking context & caching](https://platform.claude.com/docs/en/build-with-claude/thinking/reference/context-and-caching) · [Thinking pricing](https://platform.claude.com/docs/en/build-with-claude/thinking/pricing) · [Extended thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking) · [Migration](https://platform.claude.com/docs/en/build-with-claude/extended-thinking/migration) · [Effort](https://platform.claude.com/docs/en/build-with-claude/effort) · [Sonnet 5.5 migration guide](https://platform.claude.com/docs/en/models/sonnet-5-5/migration-guide)
- [Batch processing](https://platform.claude.com/docs/en/build-with-claude/batch-processing) · [Batches API Reference](https://platform.claude.com/docs/en/api/http/messages/batches?version=2026-10-21)
- [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) · [Tool use with prompt caching](https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching) · [Mid-conversation system messages](https://platform.claude.com/docs/en/build-with-claude/mid-conversation-system-messages) · [Cache diagnostics](https://platform.claude.com/docs/en/build-with-claude/cache-diagnostics) · [Optimizing for cost and intelligence](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence) · [Anthropic `claude-api` prompt-caching reference](https://github.com/anthropics/skills/blob/main/skills/claude-api/shared/prompt-caching.md?plain=1)
- [Context windows](https://platform.claude.com/docs/en/build-with-claude/context-windows) · [Compaction overview](https://platform.claude.com/docs/en/build-with-claude/compaction) · [Compaction on demand](https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand) · [Compaction at a token threshold](https://platform.claude.com/docs/en/build-with-claude/compaction-threshold) · [Context editing](https://platform.claude.com/docs/en/build-with-claude/context-editing) · [Token counting](https://platform.claude.com/docs/en/build-with-claude/token-counting) · [Manage tool context](https://platform.claude.com/docs/en/agents-and-tools/tool-use/manage-tool-context) · [Context engineering cookbook](https://platform.claude.com/cookbook/tool-use-context-engineering-context-engineering-tools)
- [Citations](https://platform.claude.com/docs/en/build-with-claude/citations) · [Search results](https://platform.claude.com/docs/en/build-with-claude/search-results) · [Messages API reference](https://platform.claude.com/docs/en/api/messages/create)
- [XML tags](https://console.anthropic.com/docs/en/build-with-claude/prompt-engineering/use-xml-tags) · [Multishot prompting](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting) · [Reduce hallucinations](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/reduce-hallucinations) · [Prompt engineering best practices](https://claude.com/blog/best-practices-for-prompt-engineering)
- [Effective context engineering](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) · [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents) · [Evaluator-optimizer cookbook](https://platform.claude.com/cookbook/patterns-agents-evaluator-optimizer) · [Multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system) · [Effective harnesses](https://anthropic.com/engineering/effective-harnesses-for-long-running-agents) · [When to use multi-agent systems](https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them) · [Multi-agent coordination patterns](https://claude.com/blog/multi-agent-coordination-patterns) · [Worse Together (2026)](https://alignment.anthropic.com/2026/worse-together) · [Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) · [Develop tests](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests)
