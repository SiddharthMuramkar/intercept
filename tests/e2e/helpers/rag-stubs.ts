import http from "node:http";
import type { AddressInfo } from "node:net";
import { RAG_EMBEDDING_DIM } from "@/core/rag/constants";

function deterministicEmbedding(text: string): number[] {
  const lower = text.toLowerCase();
  const vec = new Array<number>(RAG_EMBEDDING_DIM).fill(0);
  const features: Array<[RegExp, number]> = [
    [/stop_reason|agentic|loop|end_turn|tool_use/, 0],
    [/pretooluse|hook|exit code|lifecycle/, 1],
    [/max-budget-usd|headless|max-turns|ci\/cd|review\.md/, 2],
    [/mcp|modelcontextprotocol|stateless|transport/, 3],
    [/cache|prefix|compaction|sliding window|context/, 4],
    [/misconception|remediation|trap|distractor/, 5],
  ];
  let matched = false;
  for (const [re, idx] of features) {
    if (re.test(lower)) {
      vec[idx] = 1;
      matched = true;
    }
  }
  if (!matched) {
    // Simple deterministic hash projection across higher buckets for unrelated text.
    let hash = 2166136261;
    for (let i = 0; i < lower.length; i += 1) {
      hash ^= lower.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const bucket = 16 + (Math.abs(hash) % (RAG_EMBEDDING_DIM - 16));
    vec[bucket] = 1;
  }
  const norm = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

export interface RagStubHandle {
  readonly baseUrl: string;
  readonly debugBaseUrl: string;
  readonly close: () => Promise<void>;
}

/** Deterministic local HuggingFace TEI stub for hermetic Playwright E2E tests. */
export async function startTeiStub(): Promise<RagStubHandle> {
  let mode: "ok" | "slow" | "error_500" = "ok";
  let embedCalls = 0;

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";

    if (req.method === "GET" && url === "/__debug/state") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ mode, embedCalls }));
      return;
    }
    if (req.method === "POST" && url === "/__debug/reset") {
      mode = "ok";
      embedCalls = 0;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "POST" && url === "/__debug/mode") {
      const chunks: Buffer[] = [];
      for await (const chunk of req)
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        mode: "ok" | "slow" | "error_500";
      };
      mode = body.mode;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, mode }));
      return;
    }
    if (req.method === "GET" && url === "/health") {
      res.writeHead(mode === "error_500" ? 503 : 200);
      res.end(mode === "error_500" ? "unhealthy" : "ok");
      return;
    }
    if (req.method === "POST" && url === "/embed") {
      embedCalls += 1;
      const chunks: Buffer[] = [];
      for await (const chunk of req)
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { inputs?: string[] };
      const inputs = Array.isArray(body.inputs) ? body.inputs : [];

      if (mode === "slow") {
        await new Promise((resolve) => setTimeout(resolve, 1_100));
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify(inputs.map((t) => deterministicEmbedding(t))));
        return;
      }
      if (mode === "error_500") {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "TEI stub forced failure" }));
        return;
      }

      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify(inputs.map((t) => deterministicEmbedding(t))));
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    debugBaseUrl: baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

/** Deterministic local Parallel v1 Search & Extract stub enforcing strict v1 request contract. */
export async function startParallelStub(): Promise<RagStubHandle> {
  let mode: "ok" | "error_500" = "ok";
  let searchCalls = 0;
  let extractCalls = 0;
  const capturedUrls: string[] = [];

  const server = http.createServer(async (req, res) => {
    const url = req.url ?? "/";

    if (req.method === "GET" && url === "/__debug/state") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ mode, searchCalls, extractCalls, capturedUrls }));
      return;
    }
    if (req.method === "POST" && url === "/__debug/reset") {
      mode = "ok";
      searchCalls = 0;
      extractCalls = 0;
      capturedUrls.length = 0;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (req.method === "POST" && url === "/__debug/mode") {
      const chunks: Buffer[] = [];
      for await (const chunk of req)
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as {
        mode: "ok" | "error_500";
      };
      mode = body.mode;
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true, mode }));
      return;
    }

    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const body = chunks.length
      ? (JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>)
      : {};

    if (req.method === "POST" && url === "/v1/search") {
      searchCalls += 1;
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
            error: { message: "Invalid v1 search payload", ref_id: "e2e-422" },
          }),
        );
        return;
      }
      if (mode === "error_500") {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            type: "error",
            error: { message: "Parallel stub forced outage", ref_id: "e2e-500" },
          }),
        );
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          search_id: `search_e2e_${searchCalls}`,
          session_id: body.session_id ?? "e2e",
          results: [
            {
              url: "https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons",
              title: "Handling Stop Reasons (Live Official Docs)",
              excerpts: ["Live runtimes also emit pause_turn and refusal stop_reason values."],
              publish_date: "2026-12-21",
            },
            {
              url: "https://evil.example.com/should-be-filtered",
              title: "Untrusted Result",
              excerpts: ["Must never appear in citations."],
            },
          ],
        }),
      );
      return;
    }

    if (req.method === "POST" && url === "/v1/extract") {
      extractCalls += 1;
      const urls = Array.isArray(body.urls) ? (body.urls as string[]) : [];
      capturedUrls.push(...urls);
      if (mode === "error_500") {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            type: "error",
            error: { message: "Parallel extract outage", ref_id: "e2e-500" },
          }),
        );
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          extract_id: `extract_e2e_${extractCalls}`,
          session_id: body.session_id ?? "e2e",
          results: urls.map((u) => ({
            url: u,
            title: "Official Doc Page",
            excerpts: ["Extracted official excerpt."],
          })),
          errors: [],
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    debugBaseUrl: baseUrl,
    close: () =>
      new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}
