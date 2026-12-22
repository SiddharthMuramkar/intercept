import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { AiCallTelemetryRecordInput } from "@/core/observability/types";
import { VirtualClock } from "@/core/ports/clock";
import {
  computeParallelExtractCostMicroUsd,
  computeParallelSearchCostMicroUsd,
} from "@/core/quotas/config";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import { LITHOSAI_TUTOR_MODEL } from "@/core/tutor/constants";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";
import { createParallelSearchAdapter } from "@/lib/rag/parallel-adapter";

function sseResponse(frames: unknown[], status = 200): Response {
  const body = `${frames
    .map((f) => `data: ${typeof f === "string" ? f : JSON.stringify(f)}\n\n`)
    .join("")}data: [DONE]\n\n`;
  return new Response(body, {
    status,
    headers: { "content-type": "text/event-stream" },
  });
}

describe("per-HTTP-call telemetry adapter instrumentation", () => {
  it("records one telemetry row per LithosAI streaming HTTP attempt (retries, empty length, 401, 402) and never leaks telemetry metadata onto the wire", async () => {
    const events: AiCallTelemetryRecordInput[] = [];
    const wireBodies: Record<string, unknown>[] = [];
    let callIdx = 0;

    const fakeFetch: typeof fetch = async (_input, init) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      wireBodies.push(body);
      callIdx += 1;

      if (callIdx === 1) {
        return new Response(
          JSON.stringify({ error: { message: "transient", type: "server_error" } }),
          { status: 500, headers: { "content-type": "application/json" } },
        );
      }
      if (callIdx === 2) {
        return sseResponse([
          { choices: [{ index: 0, delta: { role: "assistant", content: "Hello" } }] },
          { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
          {
            choices: [],
            usage: {
              prompt_tokens: 10_000,
              completion_tokens: 2_000,
              total_tokens: 12_000,
              prompt_tokens_details: { cached_tokens: 6_000 },
              completion_tokens_details: { reasoning_tokens: 1_500 },
            },
          },
        ]);
      }
      if (callIdx === 3) {
        return sseResponse([
          { choices: [{ index: 0, delta: { reasoning_content: "too long" } }] },
          { choices: [{ index: 0, delta: {}, finish_reason: "length" }] },
          {
            choices: [],
            usage: {
              prompt_tokens: 1_000,
              completion_tokens: 500,
              total_tokens: 1_500,
              prompt_tokens_details: { cached_tokens: 0 },
              completion_tokens_details: { reasoning_tokens: 500 },
            },
          },
        ]);
      }
      if (callIdx === 4) {
        return new Response(
          JSON.stringify({
            error: { message: "bad key", code: "invalid_api_key" },
          }),
          { status: 401, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          error: { message: "out of credit", code: "insufficient_quota" },
        }),
        { status: 402, headers: { "content-type": "application/json" } },
      );
    };

    const adapter = createLithosAiAdapter({
      apiKey: "sk-test-123",
      baseUrl: "http://127.0.0.1:9999/v1",
      model: LITHOSAI_TUTOR_MODEL,
      fetch: fakeFetch,
      maxPreFirstChunkRetries: 1,
      onCallComplete: (ev) => {
        events.push(ev);
      },
    });

    // Call 1 (500 retry) + Call 2 (200 ok)
    for await (const _chunk of adapter.streamCompletion({
      messages: [{ role: "user", content: "Explain stop_reason" }],
      maxCompletionTokens: 16_384,
      telemetry: { purpose: "tutor_turn", turnIndex: 2 },
    })) {
      // consume
    }

    // Call 3 (empty length truncation)
    for await (const _chunk of adapter.streamCompletion({
      messages: [{ role: "user", content: "Truncate me" }],
      maxCompletionTokens: 16_384,
      telemetry: { purpose: "tutor_tool_step", turnIndex: 3 },
    })) {
      // consume
    }

    // Call 4 (401)
    await expect(async () => {
      for await (const _chunk of adapter.streamCompletion({
        messages: [{ role: "user", content: "Auth fail" }],
        maxCompletionTokens: 16_384,
        telemetry: { purpose: "tutor_turn", turnIndex: 2 },
      })) {
        // consume
      }
    }).rejects.toThrow();

    // Call 5 (402)
    await expect(async () => {
      for await (const _chunk of adapter.streamCompletion({
        messages: [{ role: "user", content: "Billing fail" }],
        maxCompletionTokens: 16_384,
        telemetry: { purpose: "tutor_turn", turnIndex: 2 },
      })) {
        // consume
      }
    }).rejects.toThrow();

    // Telemetry metadata MUST NEVER leak onto wire payloads.
    for (const body of wireBodies) {
      expect("telemetry" in body).toBe(false);
    }

    expect(events).toHaveLength(5);
    expect(events[0]).toMatchObject({
      provider: "lithosai",
      purpose: "tutor_turn",
      turnIndex: 2,
      attemptNumber: 1,
      outcome: "error",
      httpStatus: 500,
      errorClass: "upstream_server_error",
      costMicroUsd: 0n,
    });
    expect(events[1]).toMatchObject({
      provider: "lithosai",
      purpose: "tutor_turn",
      turnIndex: 2,
      attemptNumber: 2,
      outcome: "ok",
      httpStatus: 200,
      promptTokens: 10_000,
      cachedTokens: 6_000,
      completionTokens: 2_000,
      reasoningTokens: 1_500,
      // (10000-6000)*6 + 6000*0.3 + 2000*30 = 85800 (no double-count of reasoningTokens!)
      costMicroUsd: 85_800n,
    });
    expect(events[2]).toMatchObject({
      purpose: "tutor_tool_step",
      turnIndex: 3,
      outcome: "length_truncated",
      httpStatus: 200,
      // (1000)*6 + 500*30 = 21000
      costMicroUsd: 21_000n,
    });
    expect(events[3]).toMatchObject({
      outcome: "error",
      httpStatus: 401,
      errorClass: "unauthorized",
    });
    expect(events[4]).toMatchObject({
      outcome: "error",
      httpStatus: 402,
      errorClass: "insufficient_quota",
    });
  });

  it("records one telemetry row per LithosAI completeJson HTTP attempt (including retry and billing_probe)", async () => {
    const events: AiCallTelemetryRecordInput[] = [];
    let attempt = 0;

    const fakeFetch: typeof fetch = async () => {
      attempt += 1;
      if (attempt === 1) {
        return new Response(JSON.stringify({ error: { message: "rate" } }), {
          status: 429,
          headers: { "content-type": "application/json", "retry-after-ms": "0" },
        });
      }
      return new Response(
        JSON.stringify({
          choices: [{ index: 0, message: { content: '{"ok":true}' }, finish_reason: "stop" }],
          usage: {
            prompt_tokens: 100,
            completion_tokens: 20,
            total_tokens: 120,
            prompt_tokens_details: { cached_tokens: 0 },
            completion_tokens_details: { reasoning_tokens: 10 },
          },
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const adapter = createLithosAiAdapter({
      apiKey: "sk-test-json",
      baseUrl: "http://127.0.0.1:9999/v1",
      fetch: fakeFetch,
      maxPreFirstChunkRetries: 1,
      onCallComplete: (ev) => {
        events.push(ev);
      },
    });

    await adapter.completeJson({
      messages: [{ role: "user", content: "probe" }],
      maxCompletionTokens: 16_384,
      telemetry: { purpose: "billing_probe", turnIndex: null },
    });

    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      purpose: "billing_probe",
      attemptNumber: 1,
      outcome: "error",
      httpStatus: 429,
      errorClass: "rate_limit",
      costMicroUsd: 0n,
    });
    expect(events[1]).toMatchObject({
      purpose: "billing_probe",
      attemptNumber: 2,
      outcome: "ok",
      httpStatus: 200,
      costMicroUsd: 1_200n, // 100*6 + 20*30
    });
  });

  it("records one telemetry row per Parallel HTTP attempt including retries", async () => {
    const events: AiCallTelemetryRecordInput[] = [];
    let attempt = 0;

    const fakeFetch: typeof fetch = async (input) => {
      attempt += 1;
      const url =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (attempt === 1) {
        return new Response(JSON.stringify({ type: "error", error: { message: "temp" } }), {
          status: 500,
          headers: { "content-type": "application/json" },
        });
      }
      if (url.includes("/v1/search")) {
        return new Response(
          JSON.stringify({
            search_id: "s1",
            results: Array.from({ length: 12 }, (_, i) => ({
              url: `https://platform.claude.com/docs/en/page-${i}`,
              title: `Docs ${i}`,
              excerpts: ["hi"],
            })),
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          extract_id: "e1",
          results: [],
          errors: [],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const adapter = createParallelSearchAdapter({
      apiKey: "par-test",
      baseUrl: "http://127.0.0.1:9998",
      maxRetries: 1,
      fetch: fakeFetch,
      onCallComplete: (ev) => {
        events.push(ev);
      },
    });

    await adapter.searchOfficialDocs({
      objective: "find stop reasons",
      searchQueries: ["stop_reason"],
      sessionId: "sess-1",
    });
    await adapter.readDocPages({
      urls: [
        "https://platform.claude.com/docs/en/home",
        "https://code.claude.com/docs/en/hooks",
        "https://modelcontextprotocol.io/docs/learn/architecture",
      ],
      sessionId: "sess-1",
    });

    expect(events).toHaveLength(3);
    expect(events[0]).toMatchObject({
      provider: "parallel",
      purpose: "parallel_search",
      attemptNumber: 1,
      outcome: "error",
      httpStatus: 500,
      costMicroUsd: 0n,
    });
    expect(events[1]).toMatchObject({
      provider: "parallel",
      purpose: "parallel_search",
      attemptNumber: 2,
      outcome: "ok",
      httpStatus: 200,
      // 12 results -> 1_000n base + 2 * 100n extra = 1_200n
      costMicroUsd: computeParallelSearchCostMicroUsd(12),
    });
    expect(events[1]?.costMicroUsd).toBe(1_200n);
    expect(events[2]).toMatchObject({
      provider: "parallel",
      purpose: "parallel_extract",
      attemptNumber: 1,
      outcome: "ok",
      httpStatus: 200,
      // 3 allowlisted URLs -> 3 * 1_000n = 3_000n
      costMicroUsd: computeParallelExtractCostMicroUsd(3),
    });
    expect(events[2]?.costMicroUsd).toBe(3_000n);
  });

  it("emits CircuitBreaker state transitions for closed -> open -> half_open -> closed", () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const transitions: string[] = [];
    const breaker = new CircuitBreaker({
      failureThreshold: 2,
      cooldownMs: 30_000,
      clock,
      onStateChange: (ev) => {
        transitions.push(`${ev.prevState}->${ev.nextState}`);
      },
    });

    breaker.recordFailure();
    breaker.recordFailure();
    clock.advanceMs(30_000);
    breaker.beginHalfOpenProbeIfNeeded();
    breaker.recordSuccess();

    expect(transitions).toEqual(["closed->open", "open->half_open", "half_open->closed"]);
  });
});
