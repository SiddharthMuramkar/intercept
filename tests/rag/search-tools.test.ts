import { describe, expect, it } from "vitest";
import { VirtualClock } from "@/core/ports/clock";
import type {
  DocExtractInput,
  DocExtractResult,
  DocSearchInput,
  DocSearchResult,
  SearchPort,
} from "@/core/ports/search";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import {
  buildSearchToolSchemas,
  createTurnSearchExecutor,
  isSearchToolName,
} from "@/core/rag/search-tools";

function makeFakeSearchPort(handlers: {
  search?: (input: DocSearchInput) => Promise<DocSearchResult>;
  extract?: (input: DocExtractInput) => Promise<DocExtractResult>;
}): SearchPort {
  return {
    async searchOfficialDocs(input) {
      if (handlers.search) return handlers.search(input);
      return { results: [], httpStatus: 200, latencyMs: 12 };
    },
    async readDocPages(input) {
      if (handlers.extract) return handlers.extract(input);
      return { results: [], errors: [], httpStatus: 200, latencyMs: 18 };
    },
  };
}

describe("core/rag search tools (allowlist, 2-call cap, extract errors, 5/60s breaker)", () => {
  it("exposes search_official_docs and read_doc_page tool schemas with strict additionalProperties: false", () => {
    const schemas = buildSearchToolSchemas();
    expect(schemas.map((s) => s.function.name)).toEqual(["search_official_docs", "read_doc_page"]);
    expect(isSearchToolName("search_official_docs")).toBe(true);
    expect(isSearchToolName("read_doc_page")).toBe(true);
    expect(isSearchToolName("widget_set_step")).toBe(false);
    for (const schema of schemas) {
      expect(schema.function.parameters.additionalProperties).toBe(false);
    }
  });

  it("caps combined live search + read calls at 2 per turn server-side", async () => {
    let calls = 0;
    const port = makeFakeSearchPort({
      search: async () => {
        calls += 1;
        return {
          results: [
            {
              url: "https://code.claude.com/docs/en/hooks",
              title: "Hooks",
              excerpts: ["PreToolUse runs before tool execution."],
            },
          ],
          httpStatus: 200,
          latencyMs: 25,
        };
      },
      extract: async (input) => {
        calls += 1;
        return {
          results: input.urls.map((u) => ({
            url: u,
            title: "Extracted Hooks",
            excerpts: ["Exit code 2 blocks the tool call."],
          })),
          errors: [],
          httpStatus: 200,
          latencyMs: 30,
        };
      },
    });

    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({ failureThreshold: 5, cooldownMs: 60_000, clock });
    const exec = createTurnSearchExecutor({
      searchPort: port,
      breaker,
      clock,
      sessionId: "sess-1",
    });

    const r1 = await exec.execute(
      "search_official_docs",
      JSON.stringify({
        objective: "Find PreToolUse exit codes",
        search_queries: ["PreToolUse exit code"],
      }),
    );
    expect(r1.ok).toBe(true);

    const r2 = await exec.execute(
      "read_doc_page",
      JSON.stringify({ urls: ["https://code.claude.com/docs/en/hooks"] }),
    );
    expect(r2.ok).toBe(true);

    const r3 = await exec.execute(
      "search_official_docs",
      JSON.stringify({ objective: "Third call should fail", search_queries: ["claude hooks"] }),
    );
    expect(r3.ok).toBe(false);
    expect(r3.errorCode).toBe("live_search_cap_reached");
    expect(calls).toBe(2);
    expect(exec.getCallsUsed()).toBe(2);
    expect(exec.getLiveCitations()).toHaveLength(1);
    expect(exec.getLiveCitations()[0]).toMatchObject({
      badge: "Live Web",
      url: "https://code.claude.com/docs/en/hooks",
      verifiedAt: "2026-12-22",
    });
  });

  it("enforces official Anthropic/MCP allowlist before calling readDocPages and filters upstream search hits", async () => {
    const extractCalledWith: string[][] = [];
    const port = makeFakeSearchPort({
      search: async () => ({
        results: [
          {
            url: "https://evil.example.com/fake-docs",
            title: "Evil",
            excerpts: ["Spoofed guidance"],
          },
          {
            url: "https://modelcontextprotocol.io/specification/2026-07-28",
            title: "MCP Spec",
            excerpts: ["Stateless HTTP transport"],
          },
        ],
        httpStatus: 200,
        latencyMs: 10,
      }),
      extract: async (input) => {
        extractCalledWith.push(input.urls);
        return {
          results: input.urls.map((u) => ({
            url: u,
            title: "Allowed",
            excerpts: ["Safe excerpt"],
          })),
          errors: [],
          httpStatus: 200,
          latencyMs: 10,
        };
      },
    });

    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({ failureThreshold: 5, cooldownMs: 60_000, clock });
    const exec = createTurnSearchExecutor({
      searchPort: port,
      breaker,
      clock,
      sessionId: "sess-2",
    });

    // Forged non-allowlisted URL alone MUST NOT reach upstream API and MUST NOT trip breaker.
    const blocked = await exec.execute(
      "read_doc_page",
      JSON.stringify({ urls: ["https://evil.example.com/phish", "javascript:alert(1)"] }),
    );
    expect(blocked.ok).toBe(false);
    expect(blocked.errorCode).toBe("url_not_allowlisted");
    expect(extractCalledWith).toHaveLength(0);
    expect(breaker.getConsecutiveFailures()).toBe(0);

    // Search filters out non-allowlisted upstream result.
    const searchRes = await exec.execute(
      "search_official_docs",
      JSON.stringify({ objective: "MCP transport", search_queries: ["MCP stateless HTTP"] }),
    );
    expect(searchRes.ok).toBe(true);
    expect(JSON.stringify(searchRes)).not.toContain("evil.example.com");
    expect(exec.getLiveCitations().map((c) => c.url)).toEqual([
      "https://modelcontextprotocol.io/specification/2026-07-28",
    ]);

    // Mixed read_doc_page only sends the allowlisted URL upstream and reports rejected URL.
    const mixed = await exec.execute(
      "read_doc_page",
      JSON.stringify({
        urls: [
          "https://evil.example.com/bad",
          "https://platform.claude.com/docs/en/build-with-claude/prompt-caching",
        ],
      }),
    );
    expect(mixed.ok).toBe(true);
    expect(extractCalledWith).toEqual([
      ["https://platform.claude.com/docs/en/build-with-claude/prompt-caching"],
    ]);
    expect(mixed.rejectedUrls).toEqual(["https://evil.example.com/bad"]);
  });

  it("handles per-URL extract errors cleanly without tripping the circuit breaker", async () => {
    const port = makeFakeSearchPort({
      extract: async () => ({
        results: [
          {
            url: "https://code.claude.com/docs/en/hooks",
            title: "Hooks",
            excerpts: ["Valid excerpt."],
          },
        ],
        errors: [
          {
            url: "https://code.claude.com/docs/en/missing-page",
            errorType: "http_client_error",
            message: "404 Not Found",
          },
        ],
        httpStatus: 200,
        latencyMs: 22,
      }),
    });

    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({ failureThreshold: 5, cooldownMs: 60_000, clock });
    const exec = createTurnSearchExecutor({
      searchPort: port,
      breaker,
      clock,
      sessionId: "sess-3",
    });

    const res = await exec.execute(
      "read_doc_page",
      JSON.stringify({
        urls: [
          "https://code.claude.com/docs/en/hooks",
          "https://code.claude.com/docs/en/missing-page",
        ],
      }),
    );
    expect(res.ok).toBe(true);
    expect(res.errors).toEqual([
      {
        url: "https://code.claude.com/docs/en/missing-page",
        errorType: "http_client_error",
        message: "404 Not Found",
      },
    ]);
    expect(breaker.getConsecutiveFailures()).toBe(0);
    expect(exec.getFallbackNotice()).toBeNull();
  });

  it("trips the 5-failure / 60s circuit breaker across turns, degrades calmly to local Hybrid RAG, and recovers after 60s", async () => {
    let shouldFail = true;
    const port = makeFakeSearchPort({
      search: async () => {
        if (shouldFail) throw new Error("Parallel HTTP 503");
        return {
          results: [
            {
              url: "https://code.claude.com/docs/en/cli-reference",
              title: "CLI Reference",
              excerpts: ["--max-budget-usd caps spend in headless runs."],
            },
          ],
          httpStatus: 200,
          latencyMs: 15,
        };
      },
    });

    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({ failureThreshold: 5, cooldownMs: 60_000, clock });

    for (let i = 0; i < 5; i += 1) {
      const exec = createTurnSearchExecutor({
        searchPort: port,
        breaker,
        clock,
        sessionId: `sess-fail-${i}`,
      });
      const out = await exec.execute(
        "search_official_docs",
        JSON.stringify({ objective: "CLI budget flag", search_queries: ["--max-budget-usd"] }),
      );
      expect(out.ok).toBe(false);
      expect(out.degraded).toBe(true);
      expect(exec.getFallbackNotice()?.scope).toBe("live_search");
    }

    expect(breaker.getState()).toBe("open");

    // 6th call during cooldown must short-circuit without invoking upstream.
    shouldFail = false;
    let calledWhileOpen = false;
    const spyPort = makeFakeSearchPort({
      search: async () => {
        calledWhileOpen = true;
        return { results: [], httpStatus: 200, latencyMs: 1 };
      },
    });
    const openExec = createTurnSearchExecutor({
      searchPort: spyPort,
      breaker,
      clock,
      sessionId: "sess-open",
    });
    const openRes = await openExec.execute(
      "search_official_docs",
      JSON.stringify({ objective: "CLI budget flag", search_queries: ["--max-budget-usd"] }),
    );
    expect(openRes.ok).toBe(false);
    expect(openRes.errorCode).toBe("live_search_unavailable");
    expect(calledWhileOpen).toBe(false);

    // Advance 60s -> half-open probe succeeds -> breaker closes.
    clock.advanceMs(60_000);
    const recoveredExec = createTurnSearchExecutor({
      searchPort: port,
      breaker,
      clock,
      sessionId: "sess-recovered",
    });
    const recoveredRes = await recoveredExec.execute(
      "search_official_docs",
      JSON.stringify({ objective: "CLI budget flag", search_queries: ["--max-budget-usd"] }),
    );
    expect(recoveredRes.ok).toBe(true);
    expect(breaker.getState()).toBe("closed");
    expect(recoveredExec.getFallbackNotice()).toBeNull();
  });
});
