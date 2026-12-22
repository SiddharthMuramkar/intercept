import { describe, expect, it } from "vitest";
import { VirtualClock } from "@/core/ports/clock";
import { filterAndValidateOfficialUrls, sanitizeCitationUrl } from "@/core/rag/allowlist";
import { chunkMarkdownDocument } from "@/core/rag/chunker";
import { CircuitBreaker } from "@/core/rag/circuit-breaker";
import { buildCitationsFromChunks, buildCitationsFromWebItems } from "@/core/rag/citations";
import {
  assertDocsDirOutsideRepo,
  assertNoAssessmentItemLeakage,
  buildForbiddenFingerprints,
  RagExclusionError,
} from "@/core/rag/exclusion-guard";
import { buildCodeIdText, extractCodeIdentifiers } from "@/core/rag/identifiers";
import { OFFICIAL_EXAM_GUIDE_V1_2_URL } from "@/curriculum/registries";

describe("core/rag identifiers & code normalization", () => {
  it("extracts exact CLI flags, PascalCase hooks, snake_case fields, and markdown config files with split tokens", () => {
    const sample =
      "Run `claude -p --max-budget-usd 2.50 --append-system-prompt` with `PreToolUse`, `response.stop_reason`, and `CLAUDE.md` / `REVIEW.md`.";
    const ids = extractCodeIdentifiers(sample);
    expect(ids).toContain("--max-budget-usd");
    expect(ids).toContain("--append-system-prompt");
    expect(ids).toContain("PreToolUse");
    expect(ids).toContain("stop_reason");
    expect(ids).toContain("CLAUDE.md");
    expect(ids).toContain("REVIEW.md");

    const codeText = buildCodeIdText(sample, ids);
    expect(codeText).toContain("--max-budget-usd");
    expect(codeText).toContain("max budget usd");
    expect(codeText).toContain("PreToolUse");
    expect(codeText).toContain("pre tool use");
    expect(codeText).toContain("stop_reason");
    expect(codeText).toContain("stop reason");
  });
});

describe("core/rag official domain allowlist & URL sanitization", () => {
  it("permits only allowlisted HTTPS official Anthropic/MCP URLs and Exam Guide v1.2", () => {
    expect(sanitizeCitationUrl(OFFICIAL_EXAM_GUIDE_V1_2_URL)).toBe(OFFICIAL_EXAM_GUIDE_V1_2_URL);
    expect(sanitizeCitationUrl("https://docs.anthropic.com/en/docs/claude-code/hooks")).toBe(
      "https://docs.anthropic.com/en/docs/claude-code/hooks",
    );
    expect(sanitizeCitationUrl("https://code.claude.com/docs/en/hooks")).toBe(
      "https://code.claude.com/docs/en/hooks",
    );
    expect(
      sanitizeCitationUrl("https://platform.claude.com/docs/en/build-with-claude/prompt-caching"),
    ).toBe("https://platform.claude.com/docs/en/build-with-claude/prompt-caching");
    expect(sanitizeCitationUrl("https://modelcontextprotocol.io/specification/2026-07-28")).toBe(
      "https://modelcontextprotocol.io/specification/2026-07-28",
    );
    expect(sanitizeCitationUrl("https://github.com/anthropics/claude-code")).toBe(
      "https://github.com/anthropics/claude-code",
    );

    // Reject non-HTTPS, JS schemes, spoofed domains, ports, credentials, stale PDF IDs, wrong paths.
    expect(sanitizeCitationUrl("http://docs.anthropic.com/en/docs")).toBeNull();
    expect(sanitizeCitationUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeCitationUrl("https://docs.anthropic.com.evil.com/hooks")).toBeNull();
    expect(sanitizeCitationUrl("https://evil.com/docs.anthropic.com")).toBeNull();
    expect(sanitizeCitationUrl("https://user:pass@docs.anthropic.com/en")).toBeNull();
    expect(sanitizeCitationUrl("https://docs.anthropic.com:8443/en")).toBeNull();
    expect(sanitizeCitationUrl("https://platform.claude.com/blog/not-docs")).toBeNull();
    expect(sanitizeCitationUrl("https://github.com/evil/claude-code")).toBeNull();
    expect(
      sanitizeCitationUrl(
        "https://cc.sj-cdn.net/instructor/34hhd92iyp94a0gtbr15cy5jk/public/1794946250/v1.1.pdf",
      ),
    ).toBeNull();
  });

  it("partitions allowed vs rejected URLs cleanly", () => {
    const result = filterAndValidateOfficialUrls([
      "https://code.claude.com/docs/en/hooks",
      "https://evil.example.com/phish",
      "https://modelcontextprotocol.io/docs",
      "http://code.claude.com/docs/en/hooks",
    ]);
    expect(result.allowed).toEqual([
      "https://code.claude.com/docs/en/hooks",
      "https://modelcontextprotocol.io/docs",
    ]);
    expect(result.rejected).toEqual([
      "https://evil.example.com/phish",
      "http://code.claude.com/docs/en/hooks",
    ]);
  });
});

describe("core/rag CircuitBreaker", () => {
  it("opens after threshold failures, stays open during cooldown, then closes on half-open probe success", () => {
    const clock = new VirtualClock(new Date("2026-12-22T12:00:00.000Z"));
    const breaker = new CircuitBreaker({ failureThreshold: 3, cooldownMs: 30_000, clock });

    expect(breaker.canAttempt()).toBe(true);
    expect(breaker.getState()).toBe("closed");

    breaker.recordFailure();
    breaker.recordFailure();
    expect(breaker.canAttempt()).toBe(true);

    breaker.recordFailure();
    expect(breaker.getState()).toBe("open");
    expect(breaker.canAttempt()).toBe(false);

    clock.advanceMs(29_999);
    expect(breaker.canAttempt()).toBe(false);

    clock.advanceMs(1);
    expect(breaker.canAttempt()).toBe(true);
    expect(breaker.getState()).toBe("half_open");

    // Probe failure re-opens immediately for a full cooldown.
    breaker.recordFailure();
    expect(breaker.getState()).toBe("open");
    expect(breaker.canAttempt()).toBe(false);

    clock.advanceMs(30_000);
    expect(breaker.canAttempt()).toBe(true);
    expect(breaker.getState()).toBe("half_open");

    breaker.recordSuccess();
    expect(breaker.getState()).toBe("closed");
    expect(breaker.getConsecutiveFailures()).toBe(0);
  });
});

describe("core/rag heading-aware chunker", () => {
  it("preserves heading paths, keeps fenced code blocks intact, strips WidgetRef tags, and produces deterministic hashes", () => {
    const markdown = [
      "# Agentic Loops",
      "",
      'Inspect `stop_reason` before continuing <WidgetRef kind="node" id="gate">decision gate</WidgetRef>.',
      "",
      "## Tool Result Bundling",
      "",
      "```json",
      "{",
      '  "role": "user",',
      '  "content": [{ "type": "tool_result", "tool_use_id": "t1" }]',
      "}",
      "```",
      "",
      "### CLI Flags",
      "",
      "| Flag | Purpose |",
      "| --- | --- |",
      ...Array.from(
        { length: 40 },
        (_, i) => `| \`--flag-${i}\` | Controls headless execution behavior setting ${i} in CI. |`,
      ),
    ].join("\n");

    const chunksA = chunkMarkdownDocument({
      sourceKind: "lesson_prose",
      sourceKey: "lesson:lesson-1-1",
      docVersion: "1.2",
      title: "Agentic Loops",
      url: null,
      license: "Intercept Curriculum (first-party)",
      attribution: "Intercept",
      examDomain: 1,
      taskStatement: "1.1",
      verifiedAt: "2026-12-21",
      content: markdown,
      maxChunkChars: 900,
    });
    const chunksB = chunkMarkdownDocument({
      sourceKind: "lesson_prose",
      sourceKey: "lesson:lesson-1-1",
      docVersion: "1.2",
      title: "Agentic Loops",
      url: null,
      license: "Intercept Curriculum (first-party)",
      attribution: "Intercept",
      examDomain: 1,
      taskStatement: "1.1",
      verifiedAt: "2026-12-21",
      content: markdown,
      maxChunkChars: 900,
    });

    expect(chunksA.length).toBeGreaterThanOrEqual(3);
    expect(chunksA.map((c) => c.contentHash)).toEqual(chunksB.map((c) => c.contentHash));

    // Never leaves an unclosed code fence.
    for (const chunk of chunksA) {
      const fenceCount = (chunk.body.match(/```/g) ?? []).length;
      expect(fenceCount % 2).toBe(0);
    }

    // Strips WidgetRef JSX wrapper while preserving human label.
    expect(chunksA[0]?.body).toContain("decision gate");
    expect(chunksA[0]?.body).not.toContain("<WidgetRef");

    // Splits large table while repeating header row on continuation chunks.
    const tableChunks = chunksA.filter((c) => c.headingPath.includes("CLI Flags"));
    expect(tableChunks.length).toBeGreaterThanOrEqual(2);
    for (const tc of tableChunks) {
      expect(tc.body).toContain("| Flag | Purpose |");
    }

    // Captures identifiers cleanly.
    const allIds = chunksA.flatMap((c) => c.codeIdentifiers);
    expect(allIds).toContain("stop_reason");
    expect(allIds).toContain("--flag-0");
  });
});

describe("core/rag exclusion guard (zero Assessment Item leakage)", () => {
  it("rejects forbidden paths, key-field markers, and Assessment Item stems/rationales", () => {
    const fingerprints = buildForbiddenFingerprints([
      "A payments team builds a multi-agent checkout reviewer that must halt only when Claude emits an explicit terminal stop reason.",
      "Distractor C wrongly relies on scanning the assistant prose for the uppercase sentinel token COMPLETE before exiting the loop.",
    ]);

    // Safe chunk passes.
    expect(() =>
      assertNoAssessmentItemLeakage(
        [
          {
            sourceKind: "lesson_prose",
            sourceKey: "lesson:lesson-1-1",
            docVersion: "1.2",
            title: "Agentic Loops",
            url: null,
            license: "Intercept",
            attribution: "Intercept",
            examDomain: 1,
            taskStatement: "1.1",
            headingPath: "Agentic Loops",
            contextPrefix: "[Lesson]",
            body: "Branch on response.stop_reason instead of prose sentinels.",
            codeIdentifiers: ["stop_reason"],
            codeIdText: "stop_reason stop reason",
            contentHash: "abc123",
            verifiedAt: "2026-12-21",
          },
        ],
        fingerprints,
      ),
    ).not.toThrow();

    // Forbidden source path rejected.
    expect(() =>
      assertNoAssessmentItemLeakage(
        [
          {
            sourceKind: "lesson_prose",
            sourceKey: "src/curriculum/public/items/tests/lesson-1-1.ts",
            docVersion: "1.2",
            title: "Leak",
            url: null,
            license: "Intercept",
            attribution: "Intercept",
            examDomain: 1,
            taskStatement: "1.1",
            headingPath: "Leak",
            contextPrefix: "",
            body: "Safe body.",
            codeIdentifiers: [],
            codeIdText: "",
            contentHash: "h1",
            verifiedAt: "2026-12-21",
          },
        ],
        fingerprints,
      ),
    ).toThrow(RagExclusionError);

    // Forbidden key marker rejected.
    expect(() =>
      assertNoAssessmentItemLeakage(
        [
          {
            sourceKind: "cached_official_docs",
            sourceKey: "cached-docs:bad.md",
            docVersion: "1.2",
            title: "Bad",
            url: "https://docs.anthropic.com/en/docs/bad",
            license: "Anthropic",
            attribution: "Anthropic",
            examDomain: 1,
            taskStatement: "1.1",
            headingPath: "Bad",
            contextPrefix: "",
            body: "Contains winningRationale and item-test-1-1-01.",
            codeIdentifiers: [],
            codeIdText: "",
            contentHash: "h2",
            verifiedAt: "2026-12-21",
          },
        ],
        fingerprints,
      ),
    ).toThrow(RagExclusionError);

    // Stem fingerprint match rejected even with paraphrased framing.
    expect(() =>
      assertNoAssessmentItemLeakage(
        [
          {
            sourceKind: "cached_official_docs",
            sourceKey: "cached-docs:stem-leak.md",
            docVersion: "1.2",
            title: "Stem Leak",
            url: "https://docs.anthropic.com/en/docs/stem",
            license: "Anthropic",
            attribution: "Anthropic",
            examDomain: 1,
            taskStatement: "1.1",
            headingPath: "Stem Leak",
            contextPrefix: "",
            body: "Note: a payments team builds a multi-agent checkout reviewer that must halt only when Claude emits an explicit terminal stop reason.",
            codeIdentifiers: [],
            codeIdText: "",
            contentHash: "h3",
            verifiedAt: "2026-12-21",
          },
        ],
        fingerprints,
      ),
    ).toThrow(RagExclusionError);
  });

  it("refuses cached docs directories located inside the repository working tree", () => {
    expect(() =>
      assertDocsDirOutsideRepo(
        "/home/sid/code/intercept/.worktrees/impl-23/src/docs",
        "/home/sid/code/intercept/.worktrees/impl-23",
      ),
    ).toThrow(RagExclusionError);
    expect(() =>
      assertDocsDirOutsideRepo(
        "/tmp/intercept-vps-docs",
        "/home/sid/code/intercept/.worktrees/impl-23",
      ),
    ).not.toThrow();
  });
});

describe("core/rag citation formatting", () => {
  it("maps source kinds to canonical badges and sanitizes URLs", () => {
    const localCitations = buildCitationsFromChunks([
      {
        id: "1",
        sourceKind: "exam_guide",
        sourceKey: "exam-guide:v1.2:d1",
        docVersion: "1.2",
        title: "Domain 1 Overview",
        url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
        license: "Anthropic",
        attribution: "Anthropic",
        examDomain: 1,
        taskStatement: "1.1",
        headingPath: "Domain 1",
        contextPrefix: "",
        body: "Body",
        codeIdentifiers: [],
        contentHash: "h1",
        verifiedAt: "2026-12-21",
      },
      {
        id: "2",
        sourceKind: "cached_official_docs",
        sourceKey: "cached:hooks",
        docVersion: "2026-12",
        title: "Hooks Reference",
        url: "https://evil.example.com/spoof",
        license: "Anthropic",
        attribution: "Anthropic",
        examDomain: 3,
        taskStatement: "3.3",
        headingPath: "PreToolUse",
        contextPrefix: "",
        body: "Body",
        codeIdentifiers: ["PreToolUse"],
        contentHash: "h2",
        verifiedAt: "2026-12-20",
      },
    ]);
    expect(localCitations[0]).toMatchObject({
      badge: "Exam Guide v1.2",
      url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
      verifiedAt: "2026-12-21",
    });
    expect(localCitations[1]).toMatchObject({
      badge: "Cached Official Docs",
      url: null,
      verifiedAt: "2026-12-20",
    });

    const webCitations = buildCitationsFromWebItems(
      [
        {
          url: "https://code.claude.com/docs/en/hooks",
          title: "Claude Code Hooks",
          publishDate: "2026-12-19",
        },
        { url: "https://not-official.example.com/post", title: "Blog", publishDate: "2026-12-19" },
      ],
      "2026-12-22",
    );
    expect(webCitations).toHaveLength(1);
    expect(webCitations[0]).toMatchObject({
      badge: "Live Web",
      sourceType: "live_web",
      url: "https://code.claude.com/docs/en/hooks",
      verifiedAt: "2026-12-22",
    });
  });
});
