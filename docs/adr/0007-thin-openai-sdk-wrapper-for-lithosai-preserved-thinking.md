# Thin `openai` SDK Wrapper (`create({ stream: true })`) for LithosAI Preserved Thinking

Intercept communicates with `moonshotai/Kimi-K3.1-Pro-ultra` (`reasoning_effort: "max"`) on LithosAI via a thin typed wrapper around `openai@7.80.0` calling `client.chat.completions.create({ stream: true })` inside Next.js SSE Route Handlers, persisting verbatim `reasoning_content` alongside `content` and `tool_calls` in Postgres (`tutor_messages`) for every assistant turn. We explicitly forbid `client.chat.completions.stream()` and avoid the Vercel AI SDK so wire parameters, retry headers, and Kimi K3.1 Pro's Preserved Thinking contract stay strictly under our control.

## Considered Options

- **`openai@7.80.0` `chat.completions.stream()` helper:** Rejected because its chunk reducer omits `reasoning_content` and overwrites prior fragments via `Object.assign`, silently corrupting Preserved Thinking replay.
- **Vercel AI SDK (`ai` + `@ai-sdk/openai-compatible`):** Rejected to avoid framework-injected fields (LithosAI rejects unknown parameters with `400 unknown_parameter`), version-sensitive `reasoning_content` handling, and an extra abstraction layer over an already thin OpenAI-compatible SSE + tool loop.

## Consequences

- Requests strictly omit unsupported or cache-breaking parameters (`temperature`, `top_p`, penalties, `stop`, `logprobs`, `promptCacheKey`, `thinking`) and keep `reasoning_effort: "max"` constant within a session to preserve LithosAI's implicit prefix cache (`$0.30/1M` cached vs. `$6.00/1M` uncached).
- Stream consumers must capture `chunk.usage` before guarding `if (!chunk.choices.length)` because LithosAI emits final usage totals in an empty-choices frame.
- All **Tutor** logic depends on an injected `TutorModelPort` interface, allowing Vitest and Playwright to run against deterministic recorded SSE fixtures while an opt-in live contract check verifies LithosAI's `reasoning_content` echo end-to-end.
