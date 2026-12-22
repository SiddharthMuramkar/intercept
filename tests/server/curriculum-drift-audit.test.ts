import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { loadFullCurriculum } from "@/curriculum/keys-loader";
import {
  collectCitedUrls,
  DRIFT_AUDIT_MARKER,
  findAgedRuntimeNotes,
  parseBaselineEtags,
  probeUrls,
  renderDriftAuditMarkdown,
  runCurriculumDriftAudit,
} from "../../scripts/ops/curriculum-drift-audit";

function startStubServer() {
  let active = 0;
  let maxActive = 0;
  const serverHits = new Map<string, string[]>();
  let flaky500Calls = 0;

  const server = http.createServer((req, res) => {
    const reqUrl = req.url ?? "/";
    const method = req.method ?? "GET";
    const hits = serverHits.get(reqUrl) ?? [];
    hits.push(method);
    serverHits.set(reqUrl, hits);

    active += 1;
    if (active > maxActive) maxActive = active;
    const finish = () => {
      active -= 1;
    };
    res.on("finish", finish);
    res.on("close", finish);

    if (reqUrl === "/ok-head") {
      res.writeHead(200, { ETag: '"v1-alpha"' });
      res.end();
      return;
    }

    if (reqUrl === "/head-405") {
      if (method === "HEAD") {
        res.writeHead(405);
        res.end();
        return;
      }
      res.writeHead(200, { ETag: '"v2-get-fallback"', "Content-Type": "text/plain" });
      res.end("ok");
      return;
    }

    if (reqUrl === "/head-no-etag") {
      if (method === "HEAD") {
        res.writeHead(200);
        res.end();
        return;
      }
      res.writeHead(200, { ETag: '"v3-from-get"', "Content-Type": "text/plain" });
      res.end("ok");
      return;
    }

    if (reqUrl === "/head-403") {
      if (method === "HEAD") {
        res.writeHead(403);
        res.end();
        return;
      }
      res.writeHead(200, { ETag: '"v4-after-403"', "Content-Type": "text/plain" });
      res.end("ok");
      return;
    }

    if (reqUrl === "/head-501") {
      if (method === "HEAD") {
        res.writeHead(501);
        res.end();
        return;
      }
      res.writeHead(200, { ETag: '"v5-after-501"', "Content-Type": "text/plain" });
      res.end("ok");
      return;
    }

    if (reqUrl === "/etag-changed") {
      res.writeHead(200, { ETag: '"v2-new"' });
      res.end();
      return;
    }

    if (reqUrl === "/not-found") {
      res.writeHead(404);
      res.end("missing");
      return;
    }

    if (reqUrl === "/server-error") {
      flaky500Calls += 1;
      res.writeHead(500);
      res.end("boom");
      return;
    }

    if (reqUrl === "/slow") {
      setTimeout(() => {
        if (!res.writableEnded) {
          res.writeHead(200, { ETag: '"late"' });
          res.end();
        }
      }, 300);
      return;
    }

    if (reqUrl.startsWith("/concurrent/")) {
      setTimeout(() => {
        res.writeHead(200, { ETag: `"etag-${reqUrl}"` });
        res.end();
      }, 40);
      return;
    }

    res.writeHead(404);
    res.end();
  });

  return {
    server,
    serverHits,
    getMaxActive: () => maxActive,
    resetConcurrencyStats: () => {
      maxActive = 0;
    },
    getFlaky500Calls: () => flaky500Calls,
    listen: () =>
      new Promise<string>((resolve) => {
        server.listen(0, "127.0.0.1", () => {
          const addr = server.address() as AddressInfo;
          resolve(`http://127.0.0.1:${addr.port}`);
        });
      }),
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}

describe("curriculum-drift-audit CLI helpers & report hygiene", () => {
  const stub = startStubServer();
  let baseUrl = "";
  let closedPortUrl = "";

  beforeAll(async () => {
    baseUrl = await stub.listen();
    // Reserve and immediately close a local port to simulate a deterministic network error.
    const temp = http.createServer();
    await new Promise<void>((resolve) => temp.listen(0, "127.0.0.1", () => resolve()));
    const tempAddr = temp.address() as AddressInfo;
    closedPortUrl = `http://127.0.0.1:${tempAddr.port}/unreachable`;
    await new Promise<void>((resolve) => temp.close(() => resolve()));
  });

  afterAll(async () => {
    await stub.close();
  });

  it("deduplicates and sorts unique HTTP(S) URLs across Runtime Notes, extra URLs, and item sourceRefs", () => {
    const urls = collectCitedUrls({
      runtimeNotes: [
        {
          id: "RN-01",
          lessonId: "lesson-1-1",
          title: "Note A",
          verifiedAt: "2026-10-01",
          sourceUrl: "https://code.claude.com/docs/en/hooks#overview",
          additionalSourceUrls: [
            "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
            "mailto:ignore@example.com",
          ],
        },
      ],
      extraUrls: ["https://code.claude.com/docs/en/hooks"],
      itemSourceRefs: [
        [
          "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
          "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
          "ftp://ignore.example.com/file",
        ],
      ],
    });

    expect(urls).toEqual([
      "https://code.claude.com/docs/en/hooks",
      "https://modelcontextprotocol.io/specification/2026-07-28/server/tools",
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
    ]);
  });

  it("flags Runtime Notes strictly older than 90 days and leaves <=90-day notes clean", () => {
    const now = new Date("2026-12-22T00:00:00Z");
    const aged = findAgedRuntimeNotes(
      [
        {
          id: "RN-01",
          lessonId: "lesson-1-1",
          title: "Exactly 91 days old",
          verifiedAt: "2026-09-22",
          sourceUrl: "https://code.claude.com/docs/en/hooks",
        },
        {
          id: "RN-02",
          lessonId: "lesson-1-2",
          title: "Exactly 90 days old",
          verifiedAt: "2026-09-23",
          sourceUrl: "https://code.claude.com/docs/en/memory",
        },
        {
          id: "RN-03",
          lessonId: "lesson-1-3",
          title: "Fresh note",
          verifiedAt: "2026-12-20",
          sourceUrl: "https://code.claude.com/docs/en/skills",
        },
      ],
      now,
      90,
    );

    expect(aged).toEqual([
      {
        id: "RN-01",
        lessonId: "lesson-1-1",
        title: "Exactly 91 days old",
        verifiedAt: "2026-09-22",
        sourceUrl: "https://code.claude.com/docs/en/hooks",
        ageDays: 91,
      },
    ]);
  });

  it("probes local HTTP stubs with HEAD first, GET fallbacks, ETag diffing, error classification, and bounded concurrency", async () => {
    const baseline = {
      [`${baseUrl}/ok-head`]: '"v1-alpha"',
      [`${baseUrl}/etag-changed`]: '"v1-old"',
    };

    const results = await probeUrls(
      [
        `${baseUrl}/ok-head`,
        `${baseUrl}/head-405`,
        `${baseUrl}/head-403`,
        `${baseUrl}/head-501`,
        `${baseUrl}/head-no-etag`,
        `${baseUrl}/etag-changed`,
        `${baseUrl}/not-found`,
        `${baseUrl}/server-error`,
        `${baseUrl}/slow`,
        closedPortUrl,
      ],
      { timeoutMs: 120, concurrency: 3, maxRetries: 1, baselineEtags: baseline },
    );

    const byUrl = new Map(results.map((r) => [r.url, r]));

    expect(byUrl.get(`${baseUrl}/ok-head`)).toMatchObject({
      methodUsed: "HEAD",
      status: 200,
      etag: '"v1-alpha"',
      classification: "ok",
      etagChanged: false,
    });
    expect(byUrl.get(`${baseUrl}/head-405`)).toMatchObject({
      methodUsed: "GET",
      status: 200,
      etag: '"v2-get-fallback"',
      classification: "ok",
    });
    expect(stub.serverHits.get("/head-405")).toEqual(["HEAD", "GET"]);
    expect(byUrl.get(`${baseUrl}/head-403`)).toMatchObject({
      methodUsed: "GET",
      status: 200,
      etag: '"v4-after-403"',
      classification: "ok",
    });
    expect(byUrl.get(`${baseUrl}/head-501`)).toMatchObject({
      methodUsed: "GET",
      status: 200,
      etag: '"v5-after-501"',
      classification: "ok",
    });
    expect(byUrl.get(`${baseUrl}/head-no-etag`)).toMatchObject({
      methodUsed: "GET",
      status: 200,
      etag: '"v3-from-get"',
      classification: "ok",
    });
    expect(byUrl.get(`${baseUrl}/etag-changed`)).toMatchObject({
      methodUsed: "HEAD",
      status: 200,
      etag: '"v2-new"',
      previousEtag: '"v1-old"',
      etagChanged: true,
      classification: "etag_changed",
    });
    expect(byUrl.get(`${baseUrl}/not-found`)).toMatchObject({
      status: 404,
      classification: "http_4xx",
    });
    // 404 is not retried.
    expect(stub.serverHits.get("/not-found")).toEqual(["HEAD"]);
    expect(byUrl.get(`${baseUrl}/server-error`)).toMatchObject({
      status: 500,
      classification: "http_5xx",
    });
    // 500 is retried once (maxRetries=1 -> 2 attempts).
    expect(stub.getFlaky500Calls()).toBe(2);
    expect(byUrl.get(`${baseUrl}/slow`)).toMatchObject({
      status: null,
      classification: "timeout",
    });
    expect(byUrl.get(closedPortUrl)).toMatchObject({
      status: null,
      classification: "network_error",
    });

    // Verify bounded concurrency strictly caps simultaneous in-flight probes.
    stub.resetConcurrencyStats();
    const batchUrls = Array.from({ length: 8 }, (_, i) => `${baseUrl}/concurrent/${i}`);
    await probeUrls(batchUrls, { timeoutMs: 500, concurrency: 2, maxRetries: 0 });
    expect(stub.getMaxActive()).toBeLessThanOrEqual(2);
  });

  it("round-trips baseline ETags through rendered Markdown issue bodies and flags drift cleanly", () => {
    const markdown = renderDriftAuditMarkdown({
      generatedAt: "2026-12-22T06:17:00.000Z",
      nowDate: "2026-12-22",
      maxAgeDays: 90,
      totalUrlsChecked: 2,
      totalRuntimeNotesChecked: 3,
      hasFindings: true,
      urlChecks: [
        {
          url: "https://code.claude.com/docs/en/hooks",
          methodUsed: "HEAD",
          status: 200,
          etag: '"etag-hooks-v2"',
          previousEtag: '"etag-hooks-v1"',
          etagChanged: true,
          classification: "etag_changed",
        },
        {
          url: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
          methodUsed: "HEAD",
          status: 404,
          etag: null,
          previousEtag: '"etag-batch-v1"',
          etagChanged: false,
          classification: "http_4xx",
        },
      ],
      agedRuntimeNotes: [
        {
          id: "RN-07",
          lessonId: "lesson-3-1",
          title: "Outdated note",
          verifiedAt: "2026-08-01",
          sourceUrl: "https://code.claude.com/docs/en/memory",
          ageDays: 143,
        },
      ],
      nextBaselineEtags: {
        "https://code.claude.com/docs/en/hooks": '"etag-hooks-v2"',
        "https://platform.claude.com/docs/en/build-with-claude/batch-processing": '"etag-batch-v1"',
      },
    });

    expect(markdown.startsWith(DRIFT_AUDIT_MARKER)).toBe(true);
    expect(markdown).toContain("RN-07");
    expect(markdown).toContain("143d");
    expect(markdown).toContain("etag_changed");
    expect(markdown).toContain("http_4xx");

    const parsed = parseBaselineEtags(markdown);
    expect(parsed).toEqual({
      "https://code.claude.com/docs/en/hooks": '"etag-hooks-v2"',
      "https://platform.claude.com/docs/en/build-with-claude/batch-processing": '"etag-batch-v1"',
    });
  });

  it("never leaks answer keys, winning rationales, distractor rationales, or misconception codes into report JSON or Markdown", async () => {
    const fakeFetch = vi.fn(
      async () => new Response("", { status: 200, headers: { ETag: '"ok"' } }),
    );
    const { report, markdown } = await runCurriculumDriftAudit({
      now: new Date("2026-12-22T00:00:00Z"),
      fetchImpl: fakeFetch,
      concurrency: 10,
      maxRetries: 0,
      timeoutMs: 1000,
    });

    expect(report.totalUrlsChecked).toBeGreaterThanOrEqual(50);
    expect(report.totalRuntimeNotesChecked).toBeGreaterThanOrEqual(30);
    expect(fakeFetch).toHaveBeenCalled();

    const combined = `${JSON.stringify(report)}\n${markdown}`;
    expect(combined).not.toContain("winningRationale");
    expect(combined).not.toContain("distractorRationales");
    expect(combined).not.toContain("distractorMisconceptions");
    expect(combined).not.toContain("correctOption");

    const ds = await loadFullCurriculum();
    for (const key of ds.keys) {
      expect(combined).not.toContain(key.itemId);
      if (key.winningRationale.length >= 30) {
        expect(combined).not.toContain(key.winningRationale.slice(0, 48));
      }
      for (const opt of ["A", "B", "C", "D"] as const) {
        const rat = key.distractorRationales[opt];
        if (rat.length >= 30) {
          expect(combined).not.toContain(rat.slice(0, 48));
        }
        const mis = key.distractorMisconceptions[opt];
        if (mis) {
          expect(combined).not.toContain(mis);
        }
      }
    }
  });
});
