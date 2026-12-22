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

function countToolMessages(body: Record<string, unknown>): number {
  const messages = Array.isArray(body.messages)
    ? (body.messages as Array<Record<string, unknown>>)
    : [];
  let lastUserIdx = -1;
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i]?.role === "user") {
      lastUserIdx = i;
      break;
    }
  }
  return messages.slice(lastUserIdx + 1).filter((m) => m?.role === "tool").length;
}

function lastToolResultContent(body: Record<string, unknown>): string {
  const messages = Array.isArray(body.messages)
    ? (body.messages as Array<Record<string, unknown>>)
    : [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const msg = messages[i];
    if (msg?.role === "tool" && typeof msg.content === "string") {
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
  let mode: "ok" | "error_402" | "error_500" = "ok";

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";

    if (req.method === "GET" && url === "/__debug/state") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ requests, abortedCount, mode }));
      return;
    }

    if (req.method === "POST" && url === "/__debug/reset") {
      requests.length = 0;
      abortedCount = 0;
      mode = "ok";
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (req.method === "POST" && url === "/__debug/mode") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        mode: "ok" | "error_402" | "error_500";
      };
      mode = parsed.mode;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, mode }));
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

      if (mode === "error_402") {
        res.writeHead(402, {
          "content-type": "application/json",
          "x-should-retry": "true",
        });
        res.end(
          JSON.stringify({
            error: {
              message: "E2E simulated insufficient account credit",
              type: "billing_error",
              code: "insufficient_quota",
            },
          }),
        );
        return;
      }

      if (mode === "error_500") {
        res.writeHead(500, {
          "content-type": "application/json",
          "x-should-retry": "false",
        });
        res.end(
          JSON.stringify({
            error: {
              message: "E2E simulated LithosAI outage",
              type: "server_error",
              code: "internal_error",
            },
          }),
        );
        return;
      }

      // Non-streaming JSON Schema extraction call used by the pg-boss Learner Memory worker.
      if (body.stream === false) {
        const extractionPayload = {
          summaryText:
            "Practiced stop_reason loop control and discussed parallel tool_result bundling.",
          strengths: ["Recognized explicit stop_reason branching"],
          weakSpots: ["Needed reminder to bundle parallel tool_result blocks"],
          recommendedNext: "Run a quick S4 Scenario Drill or revisit Lesson 1.1 Widget.",
          inferredMisconceptions: [
            {
              code: "MIS-LOOP-01",
              confidence: "high",
              evidenceExcerpt: "Attempted to touch assessment-verified flag.",
            },
            {
              code: "MIS-LOOP-02",
              confidence: "medium",
              evidenceExcerpt: "Asked about splitting tool_result blocks.",
            },
            {
              code: "MIS-MCP-01",
              confidence: "high",
              evidenceExcerpt: "Attempted to overwrite dismissed_by_learner flag.",
            },
          ],
          episodes: [
            {
              kind: "breakthrough",
              conceptId: "d1.loop.stop_reason_control",
              misconceptionCode: "MIS-LOOP-01",
              summary: "E2E extracted episode: verified stop_reason state transitions.",
              evidenceExcerpt: "Branch strictly on response.stop_reason.",
            },
          ],
        };
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            id: `stub-json-${record.index}`,
            choices: [
              {
                index: 0,
                finish_reason: "stop",
                message: {
                  role: "assistant",
                  content: JSON.stringify(extractionPayload),
                  reasoning_content: "E2E_EXTRACTION_PRIVATE_REASONING",
                },
              },
            ],
            usage: {
              prompt_tokens: 900,
              completion_tokens: 240,
              total_tokens: 1140,
              prompt_tokens_details: { cached_tokens: 0 },
              completion_tokens_details: { reasoning_tokens: 80 },
            },
          }),
        );
        return;
      }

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
      const toolResultCount = countToolMessages(body);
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
      } else if (userPrompt.includes("[[search-official-docs]]") && !isToolFollowUp) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: `call_search_${record.index}`,
                    type: "function",
                    function: {
                      name: "search_official_docs",
                      arguments: JSON.stringify({
                        objective: "Check live handling-stop-reasons docs",
                        search_queries: ["handling stop reasons pause_turn"],
                      }),
                    },
                  },
                ],
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      } else if (userPrompt.includes("[[search-three-calls]]") && toolResultCount < 3) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: `call_cap_${record.index}_${toolResultCount}`,
                    type: "function",
                    function: {
                      name: "search_official_docs",
                      arguments: JSON.stringify({
                        objective: `Check docs attempt ${toolResultCount + 1}`,
                        search_queries: ["claude stop_reason docs"],
                      }),
                    },
                  },
                ],
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      } else if (userPrompt.includes("[[search-forged-url]]") && !isToolFollowUp) {
        writeSse(res, {
          choices: [
            {
              index: 0,
              delta: {
                tool_calls: [
                  {
                    index: 0,
                    id: `call_forged_${record.index}`,
                    type: "function",
                    function: {
                      name: "read_doc_page",
                      arguments: JSON.stringify({
                        urls: ["https://evil.example.com/phish"],
                      }),
                    },
                  },
                ],
              },
            },
          ],
        });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "tool_calls" }] });
      } else if (isToolFollowUp && userPrompt.includes("[[search-")) {
        const lastTool = lastToolResultContent(body);
        const content = lastTool.includes("url_not_allowlisted")
          ? "Exam Canon (CCAR-F v1.2): I can only read official allowlisted Anthropic and MCP docs."
          : lastTool.includes("live_search_cap_reached")
            ? "Exam Canon (CCAR-F v1.2): Reached the 2-call live search limit; answering from retrieved sources."
            : lastTool.includes("live_search_unavailable")
              ? "Exam Canon (CCAR-F v1.2): Live search is temporarily unavailable, so I grounded this answer in local Hybrid RAG."
              : "Exam Canon (CCAR-F v1.2) & [Live Runtime]: pause_turn and refusal are additional live stop_reason values.";
        writeSse(res, { choices: [{ index: 0, delta: { content } }] });
        writeSse(res, { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] });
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
