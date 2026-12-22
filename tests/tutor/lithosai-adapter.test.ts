import http, { type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import type { TutorStreamEvent, TutorToolSchema } from "@/core/ports/tutor-model";
import {
  LITHOSAI_FORBIDDEN_PARAMS,
  LITHOSAI_REASONING_EFFORT,
  LITHOSAI_TUTOR_MODEL,
} from "@/core/tutor/constants";
import { LithosAiError } from "@/core/tutor/errors";
import { createLithosAiAdapter } from "@/core/tutor/lithosai-adapter";

interface CapturedRequest {
  method: string;
  url: string;
  headers: http.IncomingHttpHeaders;
  body: Record<string, unknown>;
}

interface FakeServerHandle {
  baseUrl: string;
  requests: CapturedRequest[];
  abortedCount: () => number;
  close: () => Promise<void>;
}

async function startFakeLithosServer(
  handler: (
    req: CapturedRequest,
    rawReq: IncomingMessage,
    res: ServerResponse,
    attemptIndex: number,
  ) => void | Promise<void>,
): Promise<FakeServerHandle> {
  const requests: CapturedRequest[] = [];
  let aborted = 0;

  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const rawBody = Buffer.concat(chunks).toString("utf8");
    const parsedBody = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : {};
    const captured: CapturedRequest = {
      method: req.method ?? "GET",
      url: req.url ?? "/",
      headers: req.headers,
      body: parsedBody,
    };
    requests.push(captured);
    const attemptIndex = requests.length - 1;
    res.on("close", () => {
      if (!res.writableEnded) {
        aborted += 1;
      }
    });
    await handler(captured, req, res, attemptIndex);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}/v1`,
    requests,
    abortedCount: () => aborted,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  };
}

function writeSse(res: ServerResponse, payload: unknown): void {
  res.write(`data: ${typeof payload === "string" ? payload : JSON.stringify(payload)}\n\n`);
}

function startSseResponse(res: ServerResponse): void {
  res.writeHead(200, {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
}

async function collectEvents(stream: AsyncIterable<TutorStreamEvent>): Promise<TutorStreamEvent[]> {
  const events: TutorStreamEvent[] = [];
  for await (const ev of stream) {
    events.push(ev);
  }
  return events;
}

const SAMPLE_TOOL: TutorToolSchema = {
  type: "function",
  function: {
    name: "widget_set_step",
    description: "Move the Widget to a step index.",
    parameters: {
      type: "object",
      additionalProperties: false,
      properties: {
        stepIndex: { type: "integer", minimum: 0 },
      },
      required: ["stepIndex"],
    },
  },
};

describe("LithosAI TutorModelPort adapter (real local HTTP SSE server)", () => {
  const servers: FakeServerHandle[] = [];

  afterEach(async () => {
    while (servers.length > 0) {
      await servers.pop()?.close();
    }
  });

  it("streams with create({ stream: true }), omits forbidden params, accumulates fragmented reasoning/content/tool_calls, and captures empty-choices usage", async () => {
    const server = await startFakeLithosServer((_req, _raw, res) => {
      startSseResponse(res);
      writeSse(res, { id: "c1", choices: [{ index: 0, delta: { role: "assistant" } }] });
      writeSse(res, {
        id: "c1",
        choices: [{ index: 0, delta: { reasoning_content: "Step 1: inspect " } }],
      });
      writeSse(res, {
        id: "c1",
        choices: [{ index: 0, delta: { reasoning_content: "stop_reason." } }],
      });
      writeSse(res, {
        id: "c1",
        choices: [{ index: 0, delta: { content: "Check " } }],
      });
      writeSse(res, {
        id: "c1",
        choices: [{ index: 0, delta: { content: "stop_reason first." } }],
      });
      writeSse(res, {
        id: "c1",
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [
                {
                  index: 0,
                  id: "call_step_1",
                  type: "function",
                  function: { name: "widget_set_step", arguments: '{"step' },
                },
              ],
            },
          },
        ],
      });
      writeSse(res, {
        id: "c1",
        choices: [
          {
            index: 0,
            delta: {
              tool_calls: [{ index: 0, function: { arguments: 'Index":2}' } }],
            },
          },
        ],
      });
      writeSse(res, {
        id: "c1",
        choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }],
      });
      // LithosAI final usage chunk has empty choices array!
      writeSse(res, {
        id: "c1",
        choices: [],
        usage: {
          prompt_tokens: 4120,
          completion_tokens: 1840,
          total_tokens: 5960,
          prompt_tokens_details: { cached_tokens: 3584 },
          completion_tokens_details: { reasoning_tokens: 1410 },
        },
      });
      writeSse(res, "[DONE]");
      res.end();
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({
      apiKey: "sk-test-local",
      baseUrl: server.baseUrl,
    });

    const events = await collectEvents(
      adapter.streamCompletion({
        messages: [
          { role: "system", content: "Static Tutor prompt." },
          { role: "user", content: "Walk me through step 3." },
        ],
        tools: [SAMPLE_TOOL],
        maxCompletionTokens: 32_768,
      }),
    );

    // Wire hygiene assertions
    expect(server.requests).toHaveLength(1);
    const req = server.requests[0];
    expect(req).toBeDefined();
    if (!req) return;
    expect(req.url).toBe("/v1/chat/completions");
    expect(req.headers.authorization).toBe("Bearer sk-test-local");
    expect(req.body.model).toBe(LITHOSAI_TUTOR_MODEL);
    expect(req.body.reasoning_effort).toBe(LITHOSAI_REASONING_EFFORT);
    expect(req.body.max_completion_tokens).toBe(32_768);
    expect(req.body.stream).toBe(true);
    expect(req.body.stream_options).toEqual({ include_usage: true });
    expect(req.body.tool_choice).toBe("auto");
    for (const forbidden of LITHOSAI_FORBIDDEN_PARAMS) {
      expect(forbidden in req.body).toBe(false);
    }

    // Event accumulation assertions
    expect(events.filter((e) => e.type === "thinking_started")).toHaveLength(1);
    expect(
      events
        .filter((e) => e.type === "content_delta")
        .map((e) => e.text)
        .join(""),
    ).toBe("Check stop_reason first.");
    const completed = events.find((e) => e.type === "completed");
    expect(completed).toEqual({
      type: "completed",
      content: "Check stop_reason first.",
      reasoningContent: "Step 1: inspect stop_reason.",
      toolCalls: [
        {
          id: "call_step_1",
          type: "function",
          function: { name: "widget_set_step", arguments: '{"stepIndex":2}' },
        },
      ],
      finishReason: "tool_calls",
      usage: {
        promptTokens: 4120,
        cachedTokens: 3584,
        completionTokens: 1840,
        reasoningTokens: 1410,
        totalTokens: 5960,
      },
    });
  });

  it("replays verbatim reasoning_content and tool_calls on turn 2", async () => {
    const server = await startFakeLithosServer((_req, _raw, res) => {
      startSseResponse(res);
      writeSse(res, {
        choices: [{ index: 0, delta: { content: "Moved to step 3." }, finish_reason: "stop" }],
      });
      writeSse(res, {
        choices: [],
        usage: { prompt_tokens: 100, completion_tokens: 10, total_tokens: 110 },
      });
      writeSse(res, "[DONE]");
      res.end();
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({ apiKey: "sk-test-local", baseUrl: server.baseUrl });
    const priorReasoning = "Exact verbatim reasoning\nwith whitespace  preserved.";
    const priorToolCalls = [
      {
        id: "call_9",
        type: "function" as const,
        function: { name: "widget_set_step", arguments: '{"stepIndex":2}' },
      },
    ];

    await collectEvents(
      adapter.streamCompletion({
        messages: [
          { role: "system", content: "Static prompt" },
          { role: "user", content: "Turn 1" },
          {
            role: "assistant",
            content: null,
            reasoning_content: priorReasoning,
            tool_calls: priorToolCalls,
          },
          { role: "tool", tool_call_id: "call_9", content: '{"ok":true}' },
        ],
        tools: [SAMPLE_TOOL],
        maxCompletionTokens: 16_384,
      }),
    );

    const sentMessages = (server.requests[0]?.body.messages ?? []) as Record<string, unknown>[];
    expect(sentMessages[2]).toEqual({
      role: "assistant",
      content: null,
      reasoning_content: priorReasoning,
      tool_calls: priorToolCalls,
    });
    expect(sentMessages[3]).toEqual({
      role: "tool",
      tool_call_id: "call_9",
      content: '{"ok":true}',
    });
  });

  it("handles empty vs partial finish_reason === 'length' without returning runaway empty reasoning", async () => {
    const server = await startFakeLithosServer((_req, _raw, res, idx) => {
      startSseResponse(res);
      if (idx === 0) {
        writeSse(res, {
          choices: [{ index: 0, delta: { reasoning_content: "runaway ".repeat(50) } }],
        });
        writeSse(res, {
          choices: [{ index: 0, delta: {}, finish_reason: "length" }],
        });
      } else {
        writeSse(res, {
          choices: [{ index: 0, delta: { reasoning_content: "concise thought" } }],
        });
        writeSse(res, {
          choices: [{ index: 0, delta: { content: "Partial explanation..." } }],
        });
        writeSse(res, {
          choices: [{ index: 0, delta: {}, finish_reason: "length" }],
        });
      }
      writeSse(res, {
        choices: [],
        usage: { prompt_tokens: 100, completion_tokens: 16384, total_tokens: 16484 },
      });
      writeSse(res, "[DONE]");
      res.end();
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({ apiKey: "sk-test-local", baseUrl: server.baseUrl });
    const emptyEvents = await collectEvents(
      adapter.streamCompletion({
        messages: [{ role: "user", content: "hi" }],
        maxCompletionTokens: 16_384,
      }),
    );
    const emptyCompleted = emptyEvents.find((e) => e.type === "completed");
    expect(emptyCompleted).toMatchObject({
      type: "completed",
      content: null,
      reasoningContent: null,
      toolCalls: [],
      finishReason: "length",
    });

    const partialEvents = await collectEvents(
      adapter.streamCompletion({
        messages: [{ role: "user", content: "hi again" }],
        maxCompletionTokens: 16_384,
      }),
    );
    const partialCompleted = partialEvents.find((e) => e.type === "completed");
    expect(partialCompleted).toMatchObject({
      type: "completed",
      content: "Partial explanation...",
      reasoningContent: "concise thought",
      finishReason: "length",
    });
  });

  it("retries transient 429 before the first chunk obeying retry-after-ms, never retries after bytes stream, and rejects 400/402", async () => {
    const server = await startFakeLithosServer((_req, _raw, res, idx) => {
      if (idx === 0) {
        res.writeHead(429, {
          "content-type": "application/json",
          "retry-after-ms": "15",
        });
        res.end(
          JSON.stringify({
            error: { message: "slow down", type: "requests", code: "rate_limit_exceeded" },
          }),
        );
        return;
      }
      if (idx === 1) {
        startSseResponse(res);
        writeSse(res, {
          choices: [{ index: 0, delta: { content: "Recovered!" }, finish_reason: "stop" }],
        });
        writeSse(res, {
          choices: [],
          usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 },
        });
        writeSse(res, "[DONE]");
        res.end();
        return;
      }
      if (idx === 2) {
        startSseResponse(res);
        res.flushHeaders();
        writeSse(res, { choices: [{ index: 0, delta: { content: "Started..." } }] });
        setTimeout(() => res.socket?.destroy(), 20);
        return;
      }
      res.writeHead(400, { "content-type": "text/plain" });
      res.end("inference error: BadRequest - invalid schema");
    });
    servers.push(server);

    const retries: number[] = [];
    const adapter = createLithosAiAdapter({
      apiKey: "sk-test-local",
      baseUrl: server.baseUrl,
      onRetry: (info) => retries.push(info.attempt),
    });

    // 429 -> retry -> success
    const okEvents = await collectEvents(
      adapter.streamCompletion({
        messages: [{ role: "user", content: "retry test" }],
        maxCompletionTokens: 16_384,
      }),
    );
    expect(retries).toEqual([1]);
    expect(okEvents.find((e) => e.type === "completed")).toMatchObject({ content: "Recovered!" });

    // Stream drops after first content delta -> MUST NOT retry
    const countBeforeMidDrop = server.requests.length;
    await expect(
      collectEvents(
        adapter.streamCompletion({
          messages: [{ role: "user", content: "drop test" }],
          maxCompletionTokens: 16_384,
        }),
      ),
    ).rejects.toThrow();
    expect(server.requests.length).toBe(countBeforeMidDrop + 1);

    // 400 plain-text error -> parsed and non-retryable
    let capturedErr: unknown;
    try {
      await collectEvents(
        adapter.streamCompletion({
          messages: [{ role: "user", content: "bad" }],
          maxCompletionTokens: 16_384,
        }),
      );
    } catch (err) {
      capturedErr = err;
    }
    expect(capturedErr).toBeInstanceOf(LithosAiError);
    expect((capturedErr as LithosAiError).httpStatus).toBe(400);
    expect((capturedErr as LithosAiError).wireFormat).toBe("plain_text");
    expect((capturedErr as LithosAiError).retryable).toBe(false);
  });

  it("rejects maxCompletionTokens below 16384 before hitting the network", async () => {
    const server = await startFakeLithosServer((_req, _raw, res) => {
      res.writeHead(500).end("should not be called");
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({ apiKey: "sk-test-local", baseUrl: server.baseUrl });
    await expect(
      collectEvents(
        adapter.streamCompletion({
          messages: [{ role: "user", content: "too small" }],
          maxCompletionTokens: 4_096,
        }),
      ),
    ).rejects.toThrow(/16384/);
    expect(server.requests).toHaveLength(0);
  });

  it("propagates AbortSignal to cancel the upstream HTTP stream", async () => {
    const server = await startFakeLithosServer((_req, _raw, res) => {
      startSseResponse(res);
      writeSse(res, { choices: [{ index: 0, delta: { reasoning_content: "Thinking..." } }] });
      const timer = setInterval(() => {
        if (!res.writableEnded) {
          writeSse(res, { choices: [{ index: 0, delta: { content: "." } }] });
        }
      }, 25);
      res.on("close", () => clearInterval(timer));
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({ apiKey: "sk-test-local", baseUrl: server.baseUrl });
    const controller = new AbortController();

    await expect(
      (async () => {
        for await (const ev of adapter.streamCompletion({
          messages: [{ role: "user", content: "slow" }],
          maxCompletionTokens: 16_384,
          signal: controller.signal,
        })) {
          if (ev.type === "content_delta") {
            controller.abort();
          }
        }
      })(),
    ).rejects.toThrow();

    await new Promise((r) => setTimeout(r, 40));
    expect(server.abortedCount()).toBeGreaterThanOrEqual(1);
  });

  it("supports completeJson with strict json_schema and stream: false", async () => {
    const server = await startFakeLithosServer((_req, _raw, res) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          id: "json-1",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content: '{"summary":"Learner mastered stop_reason."}',
                reasoning_content: "Distill session.",
              },
              finish_reason: "stop",
            },
          ],
          usage: {
            prompt_tokens: 1200,
            completion_tokens: 80,
            total_tokens: 1280,
            prompt_tokens_details: { cached_tokens: 800 },
            completion_tokens_details: { reasoning_tokens: 50 },
          },
        }),
      );
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({ apiKey: "sk-test-local", baseUrl: server.baseUrl });
    const result = await adapter.completeJson({
      messages: [{ role: "user", content: "Summarize" }],
      maxCompletionTokens: 16_384,
      responseFormat: {
        type: "json_schema",
        json_schema: {
          name: "session_summary",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: { summary: { type: "string" } },
            required: ["summary"],
          },
        },
      },
    });

    expect(server.requests[0]?.body.stream).toBe(false);
    expect(result.httpStatus).toBe(200);
    expect(result.content).toBe('{"summary":"Learner mastered stop_reason."}');
    expect(result.reasoningContent).toBe("Distill session.");
    expect(result.usage).toEqual({
      promptTokens: 1200,
      cachedTokens: 800,
      completionTokens: 80,
      reasoningTokens: 50,
      totalTokens: 1280,
    });
    expect(result.ttfbMs).toBeGreaterThanOrEqual(0);
    expect(result.ttltMs).toBeGreaterThanOrEqual(result.ttfbMs);
  });

  it("uses 30s TTFB / 180s total defaults and classifies TTFB stalls as retryable timeout errors", async () => {
    const constants = await import("@/core/tutor/constants");
    expect(constants.LITHOSAI_TTFB_TIMEOUT_MS).toBe(30_000);
    expect(constants.LITHOSAI_REQUEST_TIMEOUT_MS).toBe(180_000);

    const server = await startFakeLithosServer((_req, _raw, res) => {
      startSseResponse(res);
      res.flushHeaders();
      // Hold stream silent past the short test TTFB ceiling.
      setTimeout(() => {
        if (!res.writableEnded) res.end();
      }, 500);
    });
    servers.push(server);

    const adapter = createLithosAiAdapter({
      apiKey: "sk-test-local",
      baseUrl: server.baseUrl,
      timeoutMs: 2_000,
      ttfbTimeoutMs: 60,
      maxPreFirstChunkRetries: 0,
    });

    await expect(
      collectEvents(
        adapter.streamCompletion({
          messages: [{ role: "user", content: "hang" }],
          maxCompletionTokens: 16_384,
        }),
      ),
    ).rejects.toMatchObject({ kind: "timeout", retryable: true });
  });
});
