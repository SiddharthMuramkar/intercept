import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chunkMarkdownDocument } from "@/core/rag/chunker";
import { RAG_EMBEDDING_DIM } from "@/core/rag/constants";
import { buildForbiddenFingerprints, RagExclusionError } from "@/core/rag/exclusion-guard";
import { OFFICIAL_EXAM_GUIDE_V1_2_URL } from "@/curriculum/registries";
import { createDbClient, type DbClient } from "@/db/client";
import { ingestRagChunksForSource, searchRagChunksHybrid } from "@/db/repositories/rag";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function makeBasisVector(axisWeights: Readonly<Record<number, number>>): number[] {
  const vec = new Array<number>(RAG_EMBEDDING_DIM).fill(0);
  let normSq = 0;
  for (const [idxStr, weight] of Object.entries(axisWeights)) {
    const idx = Number(idxStr);
    vec[idx] = weight;
    normSq += weight * weight;
  }
  const norm = Math.sqrt(normSq) || 1;
  return vec.map((v) => v / norm);
}

describe("PG18 Hybrid RAG schema, least-privilege grants, SQL RRF (k=60), and idempotent ingestion", () => {
  let pg: EphemeralPg18;
  let adminClient: DbClient;
  let appClient: DbClient;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_rag_test" });
    adminClient = createDbClient(pg.adminUrl, { max: 2 });
    appClient = createDbClient(pg.appUrl, { max: 2 });
  });

  afterAll(async () => {
    await appClient?.close();
    await adminClient?.close();
    await pg?.stop();
  });

  it("enforces SELECT-only least-privilege grants for intercept_app (no INSERT/UPDATE/DELETE)", async () => {
    // SELECT succeeds for runtime role.
    const readRes = await appClient.pool.query("SELECT COUNT(*)::int AS cnt FROM rag_chunks");
    expect(readRes.rows[0]?.cnt).toBe(0);

    // INSERT, UPDATE, DELETE MUST fail with insufficient_privilege (42501).
    await expect(
      appClient.pool.query(
        `INSERT INTO rag_chunks (source_kind, source_key, doc_version, title, license, attribution, body, content_hash, verified_at)
         VALUES ('exam_guide', 'k', '1.2', 't', 'l', 'a', 'b', 'h', '2026-12-22')`,
      ),
    ).rejects.toMatchObject({ code: "42501" });

    await expect(
      appClient.pool.query("UPDATE rag_chunks SET title = 'hacked'"),
    ).rejects.toMatchObject({ code: "42501" });

    await expect(appClient.pool.query("DELETE FROM rag_chunks")).rejects.toMatchObject({
      code: "42501",
    });
  });

  it("ingests idempotently, skips unchanged chunks, updates changed chunks, prunes obsolete versions, and enforces Assessment Item exclusion", async () => {
    const baseChunks = chunkMarkdownDocument({
      sourceKind: "lesson_prose",
      sourceKey: "lesson:lesson-test-idemp",
      docVersion: "1.2",
      title: "Prompt Caching Basics",
      url: null,
      license: "Intercept Curriculum (first-party)",
      attribution: "Intercept",
      examDomain: 5,
      taskStatement: "5.1",
      verifiedAt: "2026-12-21",
      content:
        "# Caching\n\nKeep the static prefix byte-stable across turns.\n\n## Budget\n\nPlace volatile state in the user tail.",
    });
    expect(baseChunks.length).toBeGreaterThanOrEqual(2);

    const embedCalls: number[] = [];
    const embedder = async (texts: string[]) => {
      embedCalls.push(texts.length);
      return texts.map((_, idx) => makeBasisVector({ [idx]: 1 }));
    };

    const first = await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "lesson_prose",
      chunks: baseChunks,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });
    expect(first.inserted).toBe(baseChunks.length);
    expect(first.skipped).toBe(0);
    expect(first.pruned).toBe(0);
    expect(first.embedded).toBe(baseChunks.length);

    // Rerun identical payload -> zero re-embeds, zero inserts, zero prunes.
    embedCalls.length = 0;
    const second = await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "lesson_prose",
      chunks: baseChunks,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });
    expect(second.inserted).toBe(0);
    expect(second.skipped).toBe(baseChunks.length);
    expect(second.pruned).toBe(0);
    expect(second.embedded).toBe(0);
    expect(embedCalls).toEqual([]);

    // Update one section inside same docVersion -> only changed chunk embedded; old chunk pruned!
    const modifiedChunks = chunkMarkdownDocument({
      sourceKind: "lesson_prose",
      sourceKey: "lesson:lesson-test-idemp",
      docVersion: "1.2",
      title: "Prompt Caching Basics",
      url: null,
      license: "Intercept Curriculum (first-party)",
      attribution: "Intercept",
      examDomain: 5,
      taskStatement: "5.1",
      verifiedAt: "2026-12-21",
      content:
        "# Caching\n\nKeep the static prefix byte-stable across turns.\n\n## Budget\n\nPlace volatile RAG chunks strictly in the latest user turn tail.",
    });
    const third = await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "lesson_prose",
      chunks: modifiedChunks,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });
    expect(third.inserted).toBe(1);
    expect(third.skipped).toBe(modifiedChunks.length - 1);
    expect(third.pruned).toBe(1);
    expect(third.embedded).toBe(1);

    // Version bump -> old version pruned cleanly!
    const v13Chunks = chunkMarkdownDocument({
      sourceKind: "lesson_prose",
      sourceKey: "lesson:lesson-test-idemp",
      docVersion: "1.3",
      title: "Prompt Caching Basics",
      url: null,
      license: "Intercept Curriculum (first-party)",
      attribution: "Intercept",
      examDomain: 5,
      taskStatement: "5.1",
      verifiedAt: "2026-12-22",
      content: "# Caching v1.3\n\nUpdated version content.",
    });
    const fourth = await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "lesson_prose",
      chunks: v13Chunks,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });
    expect(fourth.inserted).toBe(1);
    expect(fourth.pruned).toBe(modifiedChunks.length);

    const remainingVersions = await appClient.pool.query<{ doc_version: string }>(
      "SELECT DISTINCT doc_version FROM rag_chunks WHERE source_kind = 'lesson_prose'",
    );
    expect(remainingVersions.rows.map((r) => r.doc_version)).toEqual(["1.3"]);

    // Exclusion guard MUST throw before inserting any Assessment Item leak!
    const forbidden = buildForbiddenFingerprints([
      "A retail operations team designs a Claude workflow that triggers a manual audit whenever refund confidence falls below threshold.",
    ]);
    await expect(
      ingestRagChunksForSource(adminClient.db, {
        sourceKind: "cached_official_docs",
        forbiddenFingerprints: forbidden,
        chunks: [
          {
            sourceKind: "cached_official_docs",
            sourceKey: "cached:leak",
            docVersion: "2026-12",
            title: "Leak",
            url: "https://docs.anthropic.com/en/docs/leak",
            license: "Anthropic",
            attribution: "Anthropic",
            examDomain: 1,
            taskStatement: "1.1",
            headingPath: "Leak",
            contextPrefix: "",
            body: "Scenario: a retail operations team designs a Claude workflow that triggers a manual audit whenever refund confidence falls below threshold.",
            codeIdentifiers: [],
            codeIdText: "",
            contentHash: "leak-hash",
            verifiedAt: "2026-12-22",
          },
        ],
      }),
    ).rejects.toThrow(RagExclusionError);

    const leakedCount = await appClient.pool.query<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM rag_chunks WHERE source_key = 'cached:leak'",
    );
    expect(leakedCount.rows[0]?.cnt).toBe(0);
  });

  it("retrieves both prose concepts and exact CLI flags / identifiers (--max-budget-usd, PreToolUse) via SQL RRF (k=60) and lexical fallback", async () => {
    const docsChunks = [
      ...chunkMarkdownDocument({
        sourceKind: "exam_guide",
        sourceKey: "exam-guide:v1.2:d3-headless",
        docVersion: "1.2",
        title: "Headless CI/CD Execution Flags",
        url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
        license: "Anthropic CCAR-F Exam Guide (reference only)",
        attribution: "Anthropic CCAR-F v1.2 Exam Guide",
        examDomain: 3,
        taskStatement: "3.6",
        verifiedAt: "2026-12-21",
        content:
          "# Headless Claude Code\n\nUse `claude -p --max-budget-usd 5.00 --max-turns 10` in automated pipelines to bound spend and prevent runaway iterations.",
      }),
      ...chunkMarkdownDocument({
        sourceKind: "cached_official_docs",
        sourceKey: "cached-docs:claude-code/hooks",
        docVersion: "2026-12",
        title: "Claude Code Lifecycle Hooks",
        url: "https://code.claude.com/docs/en/hooks",
        license: "Anthropic Official Docs (VPS-only cache)",
        attribution: "Anthropic Official Documentation",
        examDomain: 3,
        taskStatement: "3.3",
        verifiedAt: "2026-12-21",
        content:
          "# Hooks\n\nA `PreToolUse` hook intercepts tool execution before it runs. Exit code 2 blocks the call deterministically.",
      }),
      ...chunkMarkdownDocument({
        sourceKind: "cached_official_docs",
        sourceKey: "cached-docs:context/compaction",
        docVersion: "2026-12",
        title: "Managing Growing Context Windows",
        url: "https://platform.claude.com/docs/en/build-with-claude/context-windows",
        license: "Anthropic Official Docs (VPS-only cache)",
        attribution: "Anthropic Official Documentation",
        examDomain: 5,
        taskStatement: "5.1",
        verifiedAt: "2026-12-21",
        content:
          "# Sliding Windows\n\nTrim stale verbose tool payloads and preserve high-signal architectural decisions when approaching token limits.",
      }),
    ];

    const vectorByKey: Record<string, number[]> = {
      "exam-guide:v1.2:d3-headless": makeBasisVector({ 10: 1 }),
      "cached-docs:claude-code/hooks": makeBasisVector({ 20: 1 }),
      "cached-docs:context/compaction": makeBasisVector({ 30: 1 }),
    };

    await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "exam_guide",
      chunks: docsChunks.filter((c) => c.sourceKind === "exam_guide"),
      embedder: async () => [
        vectorByKey["exam-guide:v1.2:d3-headless"] ?? makeBasisVector({ 1: 1 }),
      ],
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });
    await ingestRagChunksForSource(adminClient.db, {
      sourceKind: "cached_official_docs",
      chunks: docsChunks.filter((c) => c.sourceKind === "cached_official_docs"),
      embedder: async (texts) =>
        texts.map((t) =>
          t.includes("PreToolUse")
            ? (vectorByKey["cached-docs:claude-code/hooks"] ?? makeBasisVector({ 20: 1 }))
            : (vectorByKey["cached-docs:context/compaction"] ?? makeBasisVector({ 30: 1 })),
        ),
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
    });

    // 1. Hybrid prose query via intercept_app (runtime role!)
    const proseHybrid = await searchRagChunksHybrid(appClient.db, {
      query: "trim stale tool payloads approaching token limits",
      queryVector: makeBasisVector({ 30: 0.95, 10: 0.05 }),
      limit: 3,
    });
    expect(proseHybrid.mode).toBe("hybrid");
    expect(proseHybrid.hits[0]?.chunk.sourceKey).toBe("cached-docs:context/compaction");
    expect(proseHybrid.hits[0]?.matchedLegs).toContain("semantic");
    expect(proseHybrid.hits[0]?.matchedLegs).toContain("fts_en");

    // 2. Exact CLI flag `--max-budget-usd` (even with orthogonal vector biased to compaction!)
    const flagHybrid = await searchRagChunksHybrid(appClient.db, {
      query: "--max-budget-usd",
      queryVector: makeBasisVector({ 30: 1 }), // intentionally misleading vector
      limit: 3,
    });
    expect(flagHybrid.hits[0]?.chunk.sourceKey).toBe("exam-guide:v1.2:d3-headless");
    expect(flagHybrid.hits[0]?.matchedLegs.some((l) => l === "fts_code" || l === "pg_trgm")).toBe(
      true,
    );

    // 3. Exact hook identifier `PreToolUse` with domain filter (verifies SET LOCAL hnsw.iterative_scan works)
    const hookHybrid = await searchRagChunksHybrid(appClient.db, {
      query: "PreToolUse deterministic block",
      queryVector: makeBasisVector({ 20: 0.9, 30: 0.1 }),
      examDomain: 3,
      limit: 3,
    });
    expect(hookHybrid.hits[0]?.chunk.sourceKey).toBe("cached-docs:claude-code/hooks");
    expect(hookHybrid.hits.every((h) => h.chunk.examDomain === 3)).toBe(true);

    // 4. Pure lexical fallback (TEI down/timed out -> queryVector = null)
    const flagLexical = await searchRagChunksHybrid(appClient.db, {
      query: "--max-budget-usd",
      queryVector: null,
      limit: 3,
    });
    expect(flagLexical.mode).toBe("lexical_fallback");
    expect(flagLexical.hits[0]?.chunk.sourceKey).toBe("exam-guide:v1.2:d3-headless");
    expect(flagLexical.hits[0]?.matchedLegs).not.toContain("semantic");

    const hookLexical = await searchRagChunksHybrid(appClient.db, {
      query: "PreToolUse",
      queryVector: null,
      limit: 3,
    });
    expect(hookLexical.hits[0]?.chunk.sourceKey).toBe("cached-docs:claude-code/hooks");
  });
});
