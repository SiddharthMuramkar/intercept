/**
 * Thin typed OpenAI SDK wrapper for LithosAI `moonshotai/Kimi-K3.1-Pro-ultra` (ADR-0007).
 *
 * CRITICAL WIRE INVARIANTS:
 * - Always calls `client.chat.completions.create({ stream: true })`, NEVER `.stream()`
 *   (in openai@7.80.0 `.stream()` overwrites `reasoning_content` via `Object.assign`).
 * - Strictly whitelists wire parameters — never forwards unknown or cache-breaking fields.
 * - Captures `chunk.usage` BEFORE guarding `if (!chunk.choices.length)`.
 * - Retries transient failures strictly BEFORE the first chunk streams to the caller.
 */

import OpenAI from "openai";
import type { AiCallOutcome, AiCallTelemetryRecordInput } from "@/core/observability/types";
import type {
  TutorCompletionRequest,
  TutorCompletionResult,
  TutorModelPort,
  TutorStreamEvent,
  TutorToolCall,
  TutorUsage,
  TutorWireMessage,
} from "@/core/ports/tutor-model";
import {
  computeLithosAiCostMicroUsd,
  LITHOSAI_BASE_URL,
  LITHOSAI_MAX_PRE_FIRST_CHUNK_RETRIES,
  LITHOSAI_MIN_MAX_COMPLETION_TOKENS,
  LITHOSAI_REASONING_EFFORT,
  LITHOSAI_REQUEST_TIMEOUT_MS,
  LITHOSAI_RETRY_INITIAL_BACKOFF_MS,
  LITHOSAI_RETRY_WAIT_CAP_MS,
  LITHOSAI_TTFB_TIMEOUT_MS,
  LITHOSAI_TUTOR_MODEL,
} from "./constants";
import { classifyLithosAiError, LithosAiError } from "./errors";

export interface LithosAiRetryInfo {
  readonly attempt: number;
  readonly delayMs: number;
  readonly error: LithosAiError;
}

export interface LithosAiAdapterOptions {
  readonly apiKey: string;
  readonly baseUrl?: string;
  readonly model?: string;
  readonly timeoutMs?: number;
  readonly ttfbTimeoutMs?: number;
  readonly maxPreFirstChunkRetries?: number;
  readonly onRetry?: (info: LithosAiRetryInfo) => void;
  /** Invoked once per individual HTTP attempt (including retries, failures, and aborts). */
  readonly onCallComplete?: (event: AiCallTelemetryRecordInput) => void | Promise<void>;
  /** Injectable fetch for unit/contract testing without global monkey-patching. */
  readonly fetch?: typeof globalThis.fetch;
}

interface RawUsage {
  prompt_tokens?: number | null;
  completion_tokens?: number | null;
  total_tokens?: number | null;
  prompt_tokens_details?: { cached_tokens?: number | null } | null;
  completion_tokens_details?: { reasoning_tokens?: number | null } | null;
}

interface RawToolCallDelta {
  index?: number;
  id?: string;
  type?: string;
  function?: {
    name?: string;
    arguments?: string;
  };
}

interface RawDelta {
  role?: string;
  content?: string | null;
  reasoning_content?: string | null;
  tool_calls?: RawToolCallDelta[];
}

interface RawChoiceChunk {
  index?: number;
  delta?: RawDelta;
  finish_reason?: string | null;
}

interface RawStreamChunk {
  choices?: RawChoiceChunk[];
  usage?: RawUsage | null;
}

interface RawCompletionMessage {
  content?: string | null;
  reasoning_content?: string | null;
  tool_calls?: TutorToolCall[];
}

interface RawCompletionResponse {
  choices?: Array<{
    message?: RawCompletionMessage;
    finish_reason?: string | null;
  }>;
  usage?: RawUsage | null;
}

interface ToolCallAccumulator {
  id: string;
  type: "function";
  name: string;
  arguments: string;
}

function normalizeUsage(raw: RawUsage | null | undefined): TutorUsage | null {
  if (!raw) return null;
  const promptTokens = Number(raw.prompt_tokens ?? 0);
  const cachedTokens = Number(raw.prompt_tokens_details?.cached_tokens ?? 0);
  const completionTokens = Number(raw.completion_tokens ?? 0);
  const reasoningTokens = Number(raw.completion_tokens_details?.reasoning_tokens ?? 0);
  const totalTokens = Number(raw.total_tokens ?? promptTokens + completionTokens);
  return {
    promptTokens: Number.isFinite(promptTokens) ? Math.max(0, promptTokens) : 0,
    cachedTokens: Number.isFinite(cachedTokens) ? Math.max(0, cachedTokens) : 0,
    completionTokens: Number.isFinite(completionTokens) ? Math.max(0, completionTokens) : 0,
    reasoningTokens: Number.isFinite(reasoningTokens) ? Math.max(0, reasoningTokens) : 0,
    totalTokens: Number.isFinite(totalTokens) ? Math.max(0, totalTokens) : 0,
  };
}

function sanitizeWireMessage(message: TutorWireMessage): Record<string, unknown> {
  if (message.role === "assistant") {
    const out: Record<string, unknown> = {
      role: "assistant",
      content: message.content ?? null,
    };
    if (message.reasoning_content !== undefined && message.reasoning_content !== null) {
      out.reasoning_content = message.reasoning_content;
    }
    if (message.tool_calls && message.tool_calls.length > 0) {
      out.tool_calls = message.tool_calls.map((tc) => ({
        id: tc.id,
        type: "function",
        function: {
          name: tc.function.name,
          arguments: tc.function.arguments,
        },
      }));
    }
    return out;
  }

  if (message.role === "tool") {
    return {
      role: "tool",
      tool_call_id: message.tool_call_id ?? "",
      content: message.content ?? "",
    };
  }

  return {
    role: message.role,
    content: message.content ?? "",
  };
}

function validateBudget(maxCompletionTokens: number): void {
  if (
    !Number.isInteger(maxCompletionTokens) ||
    maxCompletionTokens < LITHOSAI_MIN_MAX_COMPLETION_TOKENS
  ) {
    throw new LithosAiError({
      message: `maxCompletionTokens must be an integer >= ${LITHOSAI_MIN_MAX_COMPLETION_TOKENS} for reasoning_effort="${LITHOSAI_REASONING_EFFORT}" (received ${maxCompletionTokens}).`,
      kind: "invalid_request_config",
      httpStatus: null,
      retryable: false,
    });
  }
}

/**
 * Builds the strictly whitelisted LithosAI request body.
 * Never spreads caller objects so forbidden/unknown fields cannot leak on the wire.
 */
function buildWhitelistedPayload(
  model: string,
  request: TutorCompletionRequest,
  stream: boolean,
): OpenAI.Chat.ChatCompletionCreateParams {
  validateBudget(request.maxCompletionTokens);

  const payload: Record<string, unknown> = {
    model,
    messages: request.messages.map(sanitizeWireMessage),
    reasoning_effort: LITHOSAI_REASONING_EFFORT,
    max_completion_tokens: request.maxCompletionTokens,
    stream,
  };

  if (stream) {
    payload.stream_options = { include_usage: true };
  }

  if (request.tools && request.tools.length > 0) {
    payload.tools = request.tools.map((tool) => ({
      type: "function",
      function: {
        name: tool.function.name,
        description: tool.function.description,
        parameters: tool.function.parameters,
        ...(tool.function.strict !== undefined ? { strict: tool.function.strict } : {}),
      },
    }));
    payload.tool_choice = "auto";
  }

  if (request.responseFormat) {
    payload.response_format = {
      type: "json_schema",
      json_schema: {
        name: request.responseFormat.json_schema.name,
        strict: true,
        schema: request.responseFormat.json_schema.schema,
      },
    };
  }

  return payload as unknown as OpenAI.Chat.ChatCompletionCreateParams;
}

function isAbortError(error: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (error instanceof OpenAI.APIUserAbortError) return true;
  if (error instanceof Error && error.name === "AbortError") return true;
  return false;
}

function toLithosAiError(
  error: unknown,
  signal?: AbortSignal,
  ttfbTimedOut = false,
  ttfbTimeoutMs: number = LITHOSAI_TTFB_TIMEOUT_MS,
): LithosAiError {
  if (error instanceof LithosAiError) return error;
  if (signal?.aborted) {
    return new LithosAiError({
      message: "LithosAI request aborted by caller",
      kind: "aborted",
      httpStatus: null,
      retryable: false,
      cause: error,
    });
  }
  if (ttfbTimedOut) {
    return new LithosAiError({
      message: `LithosAI TTFB timeout after ${ttfbTimeoutMs}ms`,
      kind: "timeout",
      httpStatus: null,
      retryable: true,
      cause: error,
    });
  }
  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new LithosAiError({
      message: error.message || "LithosAI request timed out",
      kind: "timeout",
      httpStatus: null,
      retryable: true,
      cause: error,
    });
  }
  if (isAbortError(error, signal)) {
    return new LithosAiError({
      message: "LithosAI request aborted by caller",
      kind: "aborted",
      httpStatus: null,
      retryable: false,
      cause: error,
    });
  }
  if (error instanceof OpenAI.APIError) {
    const status = error.status ?? 0;
    const rawPayload =
      error.error !== undefined
        ? error.error
        : error.message.replace(/^\d{3}\s+/, "").trim() || error.message;
    if (status === 0) {
      return new LithosAiError({
        message: error.message || "LithosAI connection error",
        kind: "connection_error",
        httpStatus: null,
        retryable: true,
        cause: error,
      });
    }
    return classifyLithosAiError(status, rawPayload, error.headers, error);
  }
  return new LithosAiError({
    message: error instanceof Error ? error.message : "LithosAI connection error",
    kind: "connection_error",
    httpStatus: null,
    retryable: true,
    cause: error,
  });
}

function computeBackoffMs(attempt: number, error: LithosAiError): number {
  if (error.retryAfterMs !== null) {
    return Math.min(LITHOSAI_RETRY_WAIT_CAP_MS, Math.max(0, error.retryAfterMs));
  }
  const exponential = Math.min(
    LITHOSAI_RETRY_WAIT_CAP_MS,
    LITHOSAI_RETRY_INITIAL_BACKOFF_MS * 2 ** (attempt - 1),
  );
  // Up to -25% jitter matching openai-node retry timing.
  const jitter = 0.75 + Math.random() * 0.25;
  return Math.round(exponential * jitter);
}

async function sleepWithAbort(delayMs: number, signal?: AbortSignal): Promise<void> {
  if (delayMs <= 0) return;
  if (signal?.aborted) {
    throw new LithosAiError({
      message: "LithosAI request aborted during retry backoff",
      kind: "aborted",
      httpStatus: null,
      retryable: false,
    });
  }
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    const onAbort = () => {
      clearTimeout(timer);
      reject(
        new LithosAiError({
          message: "LithosAI request aborted during retry backoff",
          kind: "aborted",
          httpStatus: null,
          retryable: false,
        }),
      );
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function createAttemptGuard(callerSignal: AbortSignal | undefined, ttfbTimeoutMs: number) {
  const controller = new AbortController();
  let ttfbTimedOut = false;
  let ttfbTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
    ttfbTimedOut = true;
    controller.abort();
  }, ttfbTimeoutMs);
  ttfbTimer.unref?.();

  const onCallerAbort = () => controller.abort();
  if (callerSignal?.aborted) {
    controller.abort();
  } else {
    callerSignal?.addEventListener("abort", onCallerAbort, { once: true });
  }

  const clearTtfb = () => {
    if (ttfbTimer !== null) {
      clearTimeout(ttfbTimer);
      ttfbTimer = null;
    }
  };

  return {
    signal: controller.signal,
    didTtfbTimeout: () => ttfbTimedOut,
    clearTtfb,
    cleanup: () => {
      clearTtfb();
      callerSignal?.removeEventListener("abort", onCallerAbort);
    },
  };
}

export function createLithosAiAdapter(options: LithosAiAdapterOptions): TutorModelPort {
  const model = options.model ?? LITHOSAI_TUTOR_MODEL;
  const maxRetries = options.maxPreFirstChunkRetries ?? LITHOSAI_MAX_PRE_FIRST_CHUNK_RETRIES;
  const ttfbTimeoutMs = options.ttfbTimeoutMs ?? LITHOSAI_TTFB_TIMEOUT_MS;

  const client = new OpenAI({
    apiKey: options.apiKey,
    baseURL: options.baseUrl ?? LITHOSAI_BASE_URL,
    timeout: options.timeoutMs ?? LITHOSAI_REQUEST_TIMEOUT_MS,
    // Retry logic is controlled explicitly below so streaming never retries after bytes emit.
    maxRetries: 0,
    ...(options.fetch ? { fetch: options.fetch } : {}),
  });

  const emitTelemetry = async (event: AiCallTelemetryRecordInput): Promise<void> => {
    if (!options.onCallComplete) return;
    try {
      await options.onCallComplete(event);
    } catch {
      // Telemetry failures never interrupt or alter live AI calls.
    }
  };

  return {
    async *streamCompletion(request: TutorCompletionRequest): AsyncIterable<TutorStreamEvent> {
      const payload = buildWhitelistedPayload(model, request, true);
      const telemetryPurpose = request.telemetry?.purpose ?? "tutor_turn";
      const telemetryTurnIndex = request.telemetry?.turnIndex ?? null;
      let attempt = 0;

      while (true) {
        const attemptNumber = attempt + 1;
        const attemptStartedAt = performance.now();
        let ttfbMs: number | null = null;
        let httpStatus: number | null = null;
        let emittedAnyEvent = false;
        let thinkingStarted = false;
        let reasoningBuffer = "";
        let contentBuffer = "";
        let finishReason: string | null = null;
        let usage: TutorUsage | null = null;
        const toolMap = new Map<number, ToolCallAccumulator>();
        const guard = createAttemptGuard(request.signal, ttfbTimeoutMs);

        try {
          const { data: streamData, response: rawResponse } = await client.chat.completions
            .create(payload as OpenAI.Chat.ChatCompletionCreateParamsStreaming, {
              signal: guard.signal,
            })
            .withResponse();
          httpStatus = rawResponse.status;
          const stream = streamData as AsyncIterable<RawStreamChunk>;

          for await (const chunk of stream) {
            if (ttfbMs === null) {
              guard.clearTtfb();
              ttfbMs = Math.max(0, Math.round(performance.now() - attemptStartedAt));
            }
            if (request.signal?.aborted) {
              throw new LithosAiError({
                message: "LithosAI stream aborted by caller",
                kind: "aborted",
                httpStatus: null,
                retryable: false,
              });
            }

            // CRITICAL: Read usage BEFORE guarding empty `choices[]`!
            if (chunk.usage) {
              usage = normalizeUsage(chunk.usage);
            }

            if (!chunk.choices || chunk.choices.length === 0) {
              continue;
            }

            const choice = chunk.choices[0];
            if (!choice) {
              continue;
            }

            if (choice.finish_reason) {
              finishReason = choice.finish_reason;
            }

            const delta = choice.delta;
            if (!delta) {
              continue;
            }

            if (typeof delta.reasoning_content === "string" && delta.reasoning_content.length > 0) {
              reasoningBuffer += delta.reasoning_content;
              if (!thinkingStarted) {
                thinkingStarted = true;
                emittedAnyEvent = true;
                yield { type: "thinking_started" };
              }
            }

            if (typeof delta.content === "string" && delta.content.length > 0) {
              contentBuffer += delta.content;
              emittedAnyEvent = true;
              yield { type: "content_delta", text: delta.content };
            }

            if (Array.isArray(delta.tool_calls)) {
              for (const tc of delta.tool_calls) {
                const idx = typeof tc.index === "number" ? tc.index : 0;
                const existing = toolMap.get(idx) ?? {
                  id: "",
                  type: "function" as const,
                  name: "",
                  arguments: "",
                };
                if (typeof tc.id === "string" && tc.id.length > 0) {
                  existing.id = tc.id;
                }
                if (typeof tc.function?.name === "string" && tc.function.name.length > 0) {
                  existing.name = tc.function.name;
                }
                if (typeof tc.function?.arguments === "string") {
                  existing.arguments += tc.function.arguments;
                }
                toolMap.set(idx, existing);
              }
            }
          }

          if (request.signal?.aborted) {
            throw new LithosAiError({
              message: "LithosAI stream aborted by caller",
              kind: "aborted",
              httpStatus: null,
              retryable: false,
            });
          }

          if (guard.didTtfbTimeout()) {
            throw new LithosAiError({
              message: `LithosAI TTFB timeout after ${ttfbTimeoutMs}ms`,
              kind: "timeout",
              httpStatus: null,
              retryable: true,
            });
          }

          const toolCalls: TutorToolCall[] = [...toolMap.entries()]
            .sort(([a], [b]) => a - b)
            .filter(([, tc]) => tc.id.length > 0 && tc.name.length > 0)
            .map(([, tc]) => ({
              id: tc.id,
              type: "function",
              function: {
                name: tc.name,
                arguments: tc.arguments,
              },
            }));

          for (const toolCall of toolCalls) {
            emittedAnyEvent = true;
            yield { type: "tool_call_complete", toolCall };
          }

          const hasContent = contentBuffer.trim().length > 0;
          const isEmptyLengthTruncation =
            finishReason === "length" && !hasContent && toolCalls.length === 0;
          const ttltMs = Math.max(ttfbMs ?? 0, Math.round(performance.now() - attemptStartedAt));
          const outcome: AiCallOutcome = isEmptyLengthTruncation ? "length_truncated" : "ok";

          await emitTelemetry({
            provider: "lithosai",
            purpose: telemetryPurpose,
            model,
            turnIndex: telemetryTurnIndex,
            attemptNumber,
            outcome,
            httpStatus,
            errorClass: isEmptyLengthTruncation ? "empty_length_truncation" : null,
            promptTokens: usage?.promptTokens ?? 0,
            cachedTokens: usage?.cachedTokens ?? 0,
            completionTokens: usage?.completionTokens ?? 0,
            reasoningTokens: usage?.reasoningTokens ?? 0,
            costMicroUsd: usage ? computeLithosAiCostMicroUsd(usage) : 0n,
            ttfbMs: ttfbMs ?? ttltMs,
            ttltMs,
            occurredAt: new Date(),
          });

          yield {
            type: "completed",
            content: contentBuffer.length > 0 ? contentBuffer : null,
            // Never return runaway reasoning_content when finish_reason === "length" produced no output.
            reasoningContent: isEmptyLengthTruncation
              ? null
              : reasoningBuffer.length > 0
                ? reasoningBuffer
                : null,
            toolCalls,
            finishReason,
            usage,
          };
          return;
        } catch (error) {
          const classified = toLithosAiError(
            error,
            request.signal,
            guard.didTtfbTimeout(),
            ttfbTimeoutMs,
          );
          const ttltMs = Math.max(0, Math.round(performance.now() - attemptStartedAt));
          await emitTelemetry({
            provider: "lithosai",
            purpose: telemetryPurpose,
            model,
            turnIndex: telemetryTurnIndex,
            attemptNumber,
            outcome: classified.kind === "aborted" ? "aborted" : "error",
            httpStatus: classified.httpStatus ?? httpStatus,
            errorClass: classified.kind,
            promptTokens: usage?.promptTokens ?? 0,
            cachedTokens: usage?.cachedTokens ?? 0,
            completionTokens: usage?.completionTokens ?? 0,
            reasoningTokens: usage?.reasoningTokens ?? 0,
            costMicroUsd: usage ? computeLithosAiCostMicroUsd(usage) : 0n,
            ttfbMs,
            ttltMs,
            occurredAt: new Date(),
          });
          if (!emittedAnyEvent && classified.retryable && attempt < maxRetries) {
            attempt += 1;
            const delayMs = computeBackoffMs(attempt, classified);
            options.onRetry?.({ attempt, delayMs, error: classified });
            await sleepWithAbort(delayMs, request.signal);
            continue;
          }
          throw classified;
        } finally {
          guard.cleanup();
        }
      }
    },

    async completeJson(request: TutorCompletionRequest): Promise<TutorCompletionResult> {
      const payload = buildWhitelistedPayload(model, request, false);
      const telemetryPurpose = request.telemetry?.purpose ?? "session_extraction";
      const telemetryTurnIndex = request.telemetry?.turnIndex ?? null;
      let attempt = 0;

      while (true) {
        const attemptNumber = attempt + 1;
        const startedAt = performance.now();
        const guard = createAttemptGuard(request.signal, ttfbTimeoutMs);
        try {
          const response = await client.chat.completions
            .create(payload as OpenAI.Chat.ChatCompletionCreateParamsNonStreaming, {
              signal: guard.signal,
            })
            .withResponse();
          guard.clearTtfb();
          const ttfbMs = Math.max(0, Math.round(performance.now() - startedAt));
          const data = response.data as unknown as RawCompletionResponse;
          const choice = data.choices?.[0];
          const message = choice?.message;
          const finishReason = choice?.finish_reason ?? null;
          const content = message?.content ?? null;
          const toolCalls = Array.isArray(message?.tool_calls) ? message.tool_calls : [];
          const hasContent = typeof content === "string" && content.trim().length > 0;
          const isEmptyLengthTruncation =
            finishReason === "length" && !hasContent && toolCalls.length === 0;
          const ttltMs = Math.max(ttfbMs, Math.round(performance.now() - startedAt));
          const usage = normalizeUsage(data.usage);

          await emitTelemetry({
            provider: "lithosai",
            purpose: telemetryPurpose,
            model,
            turnIndex: telemetryTurnIndex,
            attemptNumber,
            outcome: isEmptyLengthTruncation ? "length_truncated" : "ok",
            httpStatus: response.response.status,
            errorClass: isEmptyLengthTruncation ? "empty_length_truncation" : null,
            promptTokens: usage?.promptTokens ?? 0,
            cachedTokens: usage?.cachedTokens ?? 0,
            completionTokens: usage?.completionTokens ?? 0,
            reasoningTokens: usage?.reasoningTokens ?? 0,
            costMicroUsd: usage ? computeLithosAiCostMicroUsd(usage) : 0n,
            ttfbMs,
            ttltMs,
            occurredAt: new Date(),
          });

          return {
            content,
            reasoningContent: isEmptyLengthTruncation ? null : (message?.reasoning_content ?? null),
            toolCalls,
            finishReason,
            usage,
            httpStatus: response.response.status,
            ttfbMs,
            ttltMs,
          };
        } catch (error) {
          const classified = toLithosAiError(
            error,
            request.signal,
            guard.didTtfbTimeout(),
            ttfbTimeoutMs,
          );
          const ttltMs = Math.max(0, Math.round(performance.now() - startedAt));
          await emitTelemetry({
            provider: "lithosai",
            purpose: telemetryPurpose,
            model,
            turnIndex: telemetryTurnIndex,
            attemptNumber,
            outcome: classified.kind === "aborted" ? "aborted" : "error",
            httpStatus: classified.httpStatus,
            errorClass: classified.kind,
            promptTokens: 0,
            cachedTokens: 0,
            completionTokens: 0,
            reasoningTokens: 0,
            costMicroUsd: 0n,
            ttfbMs: null,
            ttltMs,
            occurredAt: new Date(),
          });
          if (classified.retryable && attempt < maxRetries) {
            attempt += 1;
            const delayMs = computeBackoffMs(attempt, classified);
            options.onRetry?.({ attempt, delayMs, error: classified });
            await sleepWithAbort(delayMs, request.signal);
            continue;
          }
          throw classified;
        } finally {
          guard.cleanup();
        }
      }
    },
  };
}
