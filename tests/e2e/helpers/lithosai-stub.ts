import http, { type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export interface StubCapturedRequest {
  readonly index: number;
  readonly headers: Record<string, string | string[] | undefined>;
  readonly body: Record<string, unknown>;
  aborted: boolean;
}

export interface LithosAiStubHandle {
  readonly baseUrl: string;
  readonly debugBaseUrl: string;
  readonly close: () => Promise<void>;
}

function writeSse(res: ServerResponse, payload: unknown): void {
  if (res.writableEnded || res.destroyed) return;
  res.write(`data: ${typeof payload === "string" ? payload : JSON.stringify(payload)}\n\n`);
}

function lastUserText(body: Record<string, unknown>): string {
  const messages = Array.isArray(body.messages)
    ? (body.messages as Array<Record<string, unknown>>)
    : [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg?.role === "user" && typeof msg.content === "string") {
      return msg.content;
    }
  }
  return "";
}

function hasToolResultTail(body: Record<string, unknown>): boolean {
  const messages = Array.isArray(body.messages)
    ? (body.messages as Array<Record<string, unknown>>)
    : [];
  const last = messages[messages.length - 1];
  return last?.role === "tool";
}

/**
 * Deterministic local LithosAI HTTP SSE stub for hermetic Playwright E2E tests.
 * Emits authentic Kimi K3.1 Pro wire frames: fragmented reasoning_content, optional
 * tool_calls, finish chunk, empty-choices final usage chunk, and `data: [DONE]`.
 */
export async function startLithosAiStub(): Promise<LithosAiStubHandle> {
  const requests: StubCapturedRequest[] = [];
  let abortedCount = 0;

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";

    if (req.method === "GET" && url === "/__debug/state") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ requests, abortedCount }));
      return;
    }

    if (req.method === "POST" && url === "/__debug/reset") {
      requests.length = 0;
      abortedCount = 0;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "POST" && url === "/v1/chat/completions") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const record: StubCapturedRequest = {
        index: requests.length,
        headers: req.headers,
        body,
        aborted: false,
      };
      requests.push(record);

      res.writeHead(200, {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache",
        connection: "keep-alive",
      });
      res.flushHeaders();

      let closed = false;
      res.on("close", () => {
        if (!res.writableEnded) {
          closed = true;
          record.aborted = true;
          abortedCount += 1;
        }
      });

      const userPrompt = lastUserText(body);
      const isToolFollowUp = hasToolResultTail(body);
      const reasoningMarker = `E2E_REASONING_TURN_${record.index}`;

      writeSse(res, {
        id: `stub-${record.index}`,
        choices: [{ index: 0, delta: { role: "assistant" } }],
      });
      writeSse(res, {
        id: `stub-${record.index}`,
        choices: [{ index: 0, delta: { reasoning_content: `${reasoningMarker}_PART1 ` } }],
      });
      writeSse(res, {
        id: `stub-${record.index}`,
        choices: [{ index: 0, delta: { reasoning_content: `${reasoningMarker}_PART2` } }],
      });

      if (userPrompt.includes("[[slow-stream]]")) {
        for (let i = 0; i < 40; i += 1) {
          if (closed) return;
          writeSse(res, {
            id: `stub-${record.index}`,
            choices: [{ index: 0, delta: { content: `Chunk ${i + 1}. ` } }],
          });
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        if (closed) return;
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
        writeSse(res, {
          choices: [],
          usage: {
            prompt_tokens: 1800,
            completion_tokens: 200,
            total_tokens: 2000,
            prompt_tokens_details: { cached_tokens: 900 },
            completion_tokens_details: { reasoning_tokens: 60 },
          },
        });
        writeSse(res, "[DONE]");
        res.end();
        return;
      }

      let promptTokens = 2100 + record.index * 150;
      if (userPrompt.includes("[[rollover-120k]]")) {
        promptTokens = 125_000;
      }

      if (userPrompt.includes("[[trigger-length-empty]]")) {
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "length" }] });
      } else if (userPrompt.includes("[[trigger-length-partial]]")) {
        writeSse(res, {
          choices: [{ index: 0, delta: { content: "Exam Canon (CCAR-F v1.2): partial start..." } }],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "length" }] });
      } else if (userPrompt.includes("[[widget-step-2]]") && !isToolFollowUp) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: `call_step_${record.index}`,
                    type: "function",
                    function: { name: "widget_set_step", arguments: '{"stepIndex":2,' },
                  },
                ],
              },
            },
          ],
        });
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [{ index: 0, function: { arguments: '"reason":"Jump to step 3"}' } }],
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      } else if (isToolFollowUp) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                content:
                  "Exam Canon (CCAR-F v1.2): I moved the Widget to step 3 so you can inspect parallel tool execution.",
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
      } else if (userPrompt.includes("escalatedFromSimplerView")) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                content:
                  "Exam Canon (CCAR-F v1.2): Looking at your Simpler View snapshot — branch on stop_reason rather than assistant text.",
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
      } else {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                content:
                  "Exam Canon (CCAR-F v1.2): Always check response.stop_reason to decide whether the agentic loop continues.",
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
      }

      // Authentic LithosAI final usage chunk with empty choices array.
      writeSse(res, {
        id: `stub-${record.index}`,
        choices: [],
        usage: {
          prompt_tokens: promptTokens,
          completion_tokens: 180,
          total_tokens: promptTokens + 180,
          prompt_tokens_details: { cached_tokens: 1200 },
          completion_tokens_details: { reasoning_tokens: 95 },
        },
      });
      writeSse(res, "[DONE]");
      res.end();
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: { message: `Unhandled stub path ${url}` } }));
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  return {
    baseUrl: `http://127.0.0.1:${port}/v1`,
    debugBaseUrl: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((err) => (err ? reject(err) : resolve())),
      ),
  };
}
