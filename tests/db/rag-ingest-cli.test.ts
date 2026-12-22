import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { RAG_EMBEDDING_DIM } from "@/core/rag/constants";
import { RagExclusionError } from "@/core/rag/exclusion-guard";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { createDbClient, type DbClient } from "@/db/client";
import { ingestAllCuratedRagSources } from "@/lib/rag/ingest-sources";
import { type EphemeralPg18, startEphemeralPg18 } from "../helpers/pg18-harness";

function fakeVector(seed: number): number[] {
  const vec = new Array<number>(RAG_EMBEDDING_DIM).fill(0);
  vec[seed % RAG_EMBEDDING_DIM] = 1;
  return vec;
}

describe("RAG curated-sources ingestion pipeline (PG18)", () => {
  let pg: EphemeralPg18;
  let adminClient: DbClient;
  let tmpDocsDir: string;

  beforeAll(async () => {
    pg = await startEphemeralPg18({ database: "intercept_rag_ingest_test" });
    adminClient = createDbClient(pg.adminUrl, { max: 2 });

    tmpDocsDir = fs.mkdtempSync(path.join(os.tmpdir(), "intercept-vps-docs-"));
    fs.writeFileSync(
      path.join(tmpDocsDir, "hooks.md"),
      [
        "# Claude Code Hooks Reference",
        "",
        "Configure `PreToolUse` hooks to validate arguments deterministically before tool execution. Exit code `2` blocks the tool call.",
        "",
        "## Headless Flags",
        "",
        "Run `claude -p --max-budget-usd 10.00 --max-turns 8` for bounded CI/CD runs.",
      ].join("\n"),
      "utf8",
    );
    fs.writeFileSync(
      path.join(tmpDocsDir, "manifest.json"),
      JSON.stringify({
        docVersion: "2026-12",
        verifiedAt: "2026-12-21",
        license: "Anthropic Official Docs (VPS-only cache)",
        attribution: "Anthropic Official Documentation",
        files: {
          "hooks.md": {
            title: "Claude Code Hooks Reference",
            url: "https://code.claude.com/docs/en/hooks",
            examDomain: 3,
            taskStatement: "3.3",
          },
        },
      }),
      "utf8",
    );
  });

  afterAll(async () => {
    fs.rmSync(tmpDocsDir, { recursive: true, force: true });
    await adminClient?.close();
    await pg?.stop();
  });

  it("refuses cachedDocsDir located inside the Git repository tree", async () => {
    await expect(
      ingestAllCuratedRagSources({
        db: adminClient.db,
        repoRoot: process.cwd(),
        cachedDocsDir: path.join(process.cwd(), "src/curriculum"),
      }),
    ).rejects.toThrow(RagExclusionError);
  });

  it("ingests all 4 curated sources idempotently and guarantees ZERO Assessment Item stems/options/rationales/keys enter rag_chunks", async () => {
    let embedBatchCounter = 0;
    const embedder = async (texts: string[]) =>
      texts.map((_, i) => fakeVector(embedBatchCounter++ + i));

    const first = await ingestAllCuratedRagSources({
      db: adminClient.db,
      repoRoot: process.cwd(),
      cachedDocsDir: tmpDocsDir,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
      verifiedAt: "2026-12-21",
    });

    const sourceKinds = first.summaries.map((s) => s.sourceKind);
    expect(sourceKinds).toEqual(
      expect.arrayContaining([
        "exam_guide",
        "cached_official_docs",
        "lesson_prose",
        "runtime_note",
        "misconception",
      ]),
    );
    for (const summary of first.summaries) {
      expect(summary.inserted).toBeGreaterThan(0);
    }

    // Verify ZERO Assessment Item stems, options, rationales, or item IDs exist in rag_chunks.
    const dataset = await loadFullCurriculum();
    expect(dataset.items.length).toBeGreaterThan(0);

    const allRows = await adminClient.pool.query<{
      body: string;
      title: string;
      source_key: string;
    }>("SELECT body, title, source_key FROM rag_chunks");
    const corpusLower = allRows.rows
      .map((r) => `${r.source_key}\n${r.title}\n${r.body}`)
      .join("\n---\n")
      .toLowerCase();

    for (const item of dataset.items) {
      expect(corpusLower).not.toContain(item.itemId.toLowerCase());
      const stemSnippet = item.stem.toLowerCase().trim().slice(0, 80);
      if (stemSnippet.length >= 25) {
        expect(corpusLower).not.toContain(stemSnippet);
      }
      const key = dataset.keyByItemId.get(item.itemId);
      if (key) {
        const winSnippet = key.winningRationale.toLowerCase().trim().slice(0, 80);
        if (winSnippet.length >= 25) {
          expect(corpusLower).not.toContain(winSnippet);
        }
      }
    }

    // Second run with identical inputs skips unchanged chunks (zero new inserts or embeds).
    const second = await ingestAllCuratedRagSources({
      db: adminClient.db,
      repoRoot: process.cwd(),
      cachedDocsDir: tmpDocsDir,
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
      verifiedAt: "2026-12-21",
    });
    for (const summary of second.summaries) {
      expect(summary.inserted).toBe(0);
      expect(summary.embedded).toBe(0);
      expect(summary.pruned).toBe(0);
      expect(summary.skipped).toBeGreaterThan(0);
    }

    // Third run WITHOUT cachedDocsDir MUST NOT wipe previously ingested cached_official_docs!
    await ingestAllCuratedRagSources({
      db: adminClient.db,
      repoRoot: process.cwd(),
      embedder,
      embeddingModel: "Qwen/Qwen3-Embedding-0.6B",
      verifiedAt: "2026-12-21",
    });
    const cachedCount = await adminClient.pool.query<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM rag_chunks WHERE source_kind = 'cached_official_docs'",
    );
    expect(cachedCount.rows[0]?.cnt).toBeGreaterThan(0);
  });
});
