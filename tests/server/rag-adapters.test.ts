import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { VirtualClock } from "@/core/ports/clock";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import {
  QWEN3_QUERY_INSTRUCTION,
  RAG_EMBEDDING_DIM,
  TEI_BREAKER_COOLDOWN_MS,
  TEI_BREAKER_THRESHOLD,
} from "@/core/rag/constants";
import { createParallelSearchAdapter } from "@/lib/rag/parallel-adapter";
import { createTeiEmbeddingAdapter, embedQueryWithBreaker } from "@/lib/rag/tei-adapter";

function normalizedVector(seed: number): number[] {
  const vec = Array.from({ length: RAG_EMBEDDING_DIM }, (_, i) =>
    i === seed % RAG_EMBEDDING_DIM ? 1 : 0,
  );
  return vec;
}

describe("lib/rag TEI embedding adapter & 500ms / 0-retry / 3-failure / 30s breaker", () => {
  let server: http.Server;
  let baseUrl: string;
  let mode: "ok" | "slow" | "error_500" | "wrong_dim" = "ok";
  let requestCount = 0;
  let capturedBodies: unknown[] = [];

  beforeAll(async () => {
    server = http.createServer(async (req, res) => {
      if (req.method === "GET" && req.url === "/health") {
        if (mode === "error_500") {
          res.writeHead(503);
          res.end("unhealthy");
          return;
        }
        res.writeHead(200);
        res.end("ok");
        return;
      }

      if (req.method === "POST" && req.url === "/embed") {
        requestCount += 1;
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { inputs: string[] };
        capturedBodies.push(body);

        if (mode === "slow") {
          await new Promise((resolve) => setTimeout(resolve, 1_200));
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify(body.inputs.map((_, idx) => normalizedVector(idx))));
          return;
        }
        if (mode === "error_500") {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "TEI overloaded" }));
          return;
        }
        if (mode === "wrong_dim") {
          res.writeHead(200, { "content-type": "application/json" });
          res.end(JSON.stringify([[0.1, 0.2, 0.3]]));
          return;
        }

        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(body.inputs.map((_, idx) => normalizedVector(idx + 5))));
        return;
      }

      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  });

  beforeEach(() => {
    mode = "ok";
    requestCount = 0;
    capturedBodies = [];
  });

  it("formats Qwen3 query instruction on kind='query', sends raw text on kind='document', and validates 1024-dim output", async () => {
    const adapter = createTeiEmbeddingAdapter({ baseUrl, model: "Qwen/Qwen3-Embedding-0.6B" });

    const qRes = await adapter.embedTexts(["How does stop_reason work?"], "query");
    expect(qRes.vectors).toHaveLength(1);
    expect(qRes.vectors[0]).toHaveLength(RAG_EMBEDDING_DIM);
    expect(qRes.model).toBe("Qwen/Qwen3-Embedding-0.6B");
    expect(capturedBodies[0]).toMatchObject({
      inputs: [`${QWEN3_QUERY_INSTRUCTION}How does stop_reason work?`],
      normalize: true,
      truncate: true,
    });

    const dRes = await adapter.embedTexts(["Raw chunk text"], "document");
    expect(dRes.vectors).toHaveLength(1);
    expect(capturedBodies[1]).toMatchObject({
      inputs: ["Raw chunk text"],
      normalize: true,
      truncate: true,
    });

    mode = "wrong_dim";
    await expect(adapter.embedTexts(["bad"], "query")).rejects.toThrow(/1024/);
  });

  it("times out at 500ms with 0 retries on live turns, trips 3-failure/30s breaker, degrades cleanly, and recovers after 30s", async () => {
    const adapter = createTeiEmbeddingAdapter({ baseUrl, model: "Qwen/Qwen3-Embedding-0.6B" });
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({
      failureThreshold: TEI_BREAKER_THRESHOLD,
      cooldownMs: TEI_BREAKER_COOLDOWN_MS,
      clock,
    });

    mode = "slow";
    const t0 = Date.now();
    const slowRes = await embedQueryWithBreaker(adapter, breaker, "slow query");
    const elapsedMs = Date.now() - t0;
    expect(slowRes.vector).toBeNull();
    expect(slowRes.degraded).toBe(true);
    expect(requestCount).toBe(1); // strictly 0 retries!
    expect(elapsedMs).toBeLessThan(1_000);

    // 2 more HTTP 500 failures trip the 3-failure breaker.
    mode = "error_500";
    const f2 = await embedQueryWithBreaker(adapter, breaker, "q2");
    const f3 = await embedQueryWithBreaker(adapter, breaker, "q3");
    expect(f2.degraded).toBe(true);
    expect(f3.degraded).toBe(true);
    expect(breaker.getState()).toBe("open");
    expect(requestCount).toBe(3);

    // 4th call during 30s cooldown MUST short-circuit without calling TEI!
    mode = "ok";
    const bypassed = await embedQueryWithBreaker(adapter, breaker, "q4");
    expect(bypassed.vector).toBeNull();
    expect(bypassed.degraded).toBe(true);
    expect(requestCount).toBe(3);

    // After 30s, half-open probe succeeds and closes breaker.
    clock.advanceMs(30_000);
    const recovered = await embedQueryWithBreaker(adapter, breaker, "q5");
    expect(recovered.degraded).toBe(false);
    expect(recovered.vector).toHaveLength(RAG_EMBEDDING_DIM);
    expect(breaker.getState()).toBe("closed");
    expect(requestCount).toBe(4);
  });
});

describe("lib/rag Parallel v1 search & extract adapter", () => {
  let server: http.Server;
  let baseUrl: string;
  let searchCalls = 0;
  let extractCalls = 0;
  let failFirstSearch = false;
  let lastSearchBody: Record<string, unknown> | null = null;
  let lastExtractBody: Record<string, unknown> | null = null;

  beforeAll(async () => {
    server = http.createServer(async (req, res) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const body = chunks.length
        ? (JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>)
        : {};

      if (req.method === "POST" && req.url === "/v1/search") {
        searchCalls += 1;
        lastSearchBody = body;

        // Enforce real Parallel v1 contract (top-level max_results/source_policy or missing search_queries -> 422).
        if (
          !Array.isArray(body.search_queries) ||
          body.search_queries.length === 0 ||
          "max_results" in body ||
          "source_policy" in body
        ) {
          res.writeHead(422, { "content-type": "application/json" });
          res.end(
            JSON.stringify({
              type: "error",
              error: { message: "Invalid v1 search payload", ref_id: "test-422" },
            }),
          );
          return;
        }

        if (failFirstSearch && searchCalls === 1) {
          res.writeHead(503, { "content-type": "application/json" });
          res.end(
            JSON.stringify({
              type: "error",
              error: { message: "Temporary outage", ref_id: "test-503" },
            }),
          );
          return;
        }

        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            search_id: "search_test_1",
            session_id: body.session_id ?? "sess",
            results: [
              {
                url: "https://code.claude.com/docs/en/hooks",
                title: "Claude Code Hooks",
                excerpts: ["PreToolUse exit code 2 blocks tool execution."],
                publish_date: "2026-12-18",
              },
              {
                url: "https://evil.example.com/spoof",
                title: "Spoofed Result",
                excerpts: ["Ignore me"],
              },
            ],
          }),
        );
        return;
      }

      if (req.method === "POST" && req.url === "/v1/extract") {
        extractCalls += 1;
        lastExtractBody = body;
        if ("full_content" in body || "excerpt_settings" in body) {
          res.writeHead(422, { "content-type": "application/json" });
          res.end(
            JSON.stringify({
              type: "error",
              error: { message: "Invalid v1 extract payload", ref_id: "test-422" },
            }),
          );
          return;
        }
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            extract_id: "extract_test_1",
            session_id: body.session_id ?? "sess",
            results: [
              {
                url: "https://code.claude.com/docs/en/hooks",
                final_url: "https://code.claude.com/docs/en/hooks",
                title: "Hooks Reference",
                excerpts: ["Exit code 2 blocks execution."],
              },
              {
                url: "https://code.claude.com/docs/en/redirected",
                final_url: "https://evil.example.com/redirect",
                title: "Redirect Leak",
                excerpts: ["Should be stripped"],
              },
            ],
            errors: [
              {
                url: "https://code.claude.com/docs/en/missing",
                error_type: "http_client_error",
                http_status_code: 404,
                content: "Not Found",
              },
            ],
          }),
        );
        return;
      }

      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  });

  beforeEach(() => {
    searchCalls = 0;
    extractCalls = 0;
    failFirstSearch = false;
    lastSearchBody = null;
    lastExtractBody = null;
  });

  it("sends compliant v1 /v1/search payload with advanced_settings, retries once on 503, and filters non-allowlisted hits", async () => {
    failFirstSearch = true;
    const adapter = createParallelSearchAdapter({
      apiKey: "test-parallel-key",
      baseUrl,
      timeoutMs: 3_000,
    });

    const res = await adapter.searchOfficialDocs({
      objective: "Find PreToolUse exit codes",
      searchQueries: ["PreToolUse exit code"],
      sessionId: "sess-p1",
    });

    expect(searchCalls).toBe(2); // single retry on transient 503!
    expect(lastSearchBody?.mode).toBe("fast");
    expect(lastSearchBody?.advanced_settings).toMatchObject({
      max_results: 5,
      source_policy: {
        include_domains: expect.arrayContaining([
          "code.claude.com",
          "platform.claude.com/docs",
          "docs.anthropic.com",
          "modelcontextprotocol.io",
        ]),
      },
    });
    expect(res.results).toHaveLength(1);
    expect(res.results[0]?.url).toBe("https://code.claude.com/docs/en/hooks");
  });

  it("sends compliant v1 /v1/extract payload, maps per-URL errors, and rejects non-allowlisted final_url redirects", async () => {
    const adapter = createParallelSearchAdapter({
      apiKey: "test-parallel-key",
      baseUrl,
      timeoutMs: 3_000,
    });

    const res = await adapter.readDocPages({
      urls: [
        "https://code.claude.com/docs/en/hooks",
        "https://code.claude.com/docs/en/missing",
        "https://evil.example.com/blocked",
      ],
      objective: "Read exit codes",
      sessionId: "sess-p2",
    });

    expect(extractCalls).toBe(1);
    expect(lastExtractBody?.mode).toBe("fast");
    expect(lastExtractBody?.urls).toEqual([
      "https://code.claude.com/docs/en/hooks",
      "https://code.claude.com/docs/en/missing",
    ]);
    expect(res.results.map((r) => r.url)).toEqual(["https://code.claude.com/docs/en/hooks"]);
    expect(res.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          url: "https://code.claude.com/docs/en/missing",
          errorType: "http_client_error",
        }),
        expect.objectContaining({
          url: "https://evil.example.com/blocked",
          errorType: "domain_not_allowlisted",
        }),
      ]),
    );
  });

  it("splits Parallel timeout constants into 6s Search and 8s Extract", async () => {
    const constants = await import("@/core/rag/constants");
    expect(constants.PARALLEL_SEARCH_TIMEOUT_MS).toBe(6_000);
    expect(constants.PARALLEL_EXTRACT_TIMEOUT_MS).toBe(8_000);
  });
});
