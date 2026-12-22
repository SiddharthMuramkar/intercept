import "server-only";

import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { sanitizeCitationUrl } from "@/core/rag/allowlist";
import { buildSingleRagChunk, chunkMarkdownDocument } from "@/core/rag/chunker";
import { RAG_EMBEDDING_MODEL } from "@/core/rag/constants";
import {
  assertDocsDirOutsideRepo,
  assertNoAssessmentItemLeakage,
  buildForbiddenFingerprints,
  type ForbiddenFingerprints,
} from "@/core/rag/exclusion-guard";
import type { RagChunkInput, RagSourceKind } from "@/core/rag/types";
import { loadFullCurriculum } from "@/curriculum/keys-loader";
import { loadPublicCurriculum } from "@/curriculum/loader";
import {
  ACTIVE_BLUEPRINT_VERSION,
  EXAM_DOMAINS,
  EXAM_SCENARIOS,
  MISCONCEPTIONS,
  OFFICIAL_EXAM_GUIDE_V1_2_URL,
  TASK_STATEMENTS,
} from "@/curriculum/registries";
import type { AppDb } from "@/db/client";
import { type IngestRagSourceResult, ingestRagChunksForSource } from "@/db/repositories/rag";

const CachedDocsManifestSchema = z.object({
  docVersion: z.string().min(1).default("2026-12"),
  verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  license: z.string().min(1).default("Anthropic Official Docs (VPS-only cache)"),
  attribution: z.string().min(1).default("Anthropic Official Documentation"),
  files: z
    .record(
      z.string(),
      z.object({
        title: z.string().min(1),
        url: z.string().min(1),
        examDomain: z.number().int().min(1).max(5).nullable().optional(),
        taskStatement: z.string().nullable().optional(),
        docVersion: z.string().optional(),
        verifiedAt: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional(),
      }),
    )
    .default({}),
});

function domainStringToNumber(domain: string | null | undefined): number | null {
  if (!domain) return null;
  const match = /^D([1-5])$/.exec(domain);
  return match?.[1] ? Number.parseInt(match[1], 10) : null;
}

function listDocFilesRecursive(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  const out: string[] = [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      out.push(...listDocFilesRecursive(full));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".md") || entry.name.endsWith(".mdx") || entry.name.endsWith(".txt"))
    ) {
      out.push(full);
    }
  }
  return out;
}

function buildExamGuideChunks(
  examGuideDir: string | undefined,
  repoRoot: string,
  verifiedAt: string,
): RagChunkInput[] {
  const chunks: RagChunkInput[] = [];

  // Structured CCAR-F v1.2 blueprint summary derived directly from public registries.
  for (const domain of Object.values(EXAM_DOMAINS)) {
    const lines: string[] = [
      `# ${domain.id}: ${domain.name}`,
      "",
      `Exam weight: ${domain.weightPercent}% (Strict Mock Exam budget: ${domain.strictMockItemBudget}/60 items; blueprint v${ACTIVE_BLUEPRINT_VERSION}).`,
      "",
      "## Task Statements",
    ];
    for (const tsId of domain.taskStatementIds) {
      const ts = TASK_STATEMENTS[tsId];
      lines.push(`- **Task ${ts.id}**: ${ts.title}`);
      if (ts.hasV12Additions && ts.v12AdditionsSummary) {
        lines.push(`  - CCAR-F v1.2 additions: ${ts.v12AdditionsSummary}`);
      }
    }
    chunks.push(
      ...chunkMarkdownDocument({
        sourceKind: "exam_guide",
        sourceKey: `exam-guide:v${ACTIVE_BLUEPRINT_VERSION}:${domain.id.toLowerCase()}`,
        docVersion: ACTIVE_BLUEPRINT_VERSION,
        title: `CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide — ${domain.id}: ${domain.name}`,
        url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
        license: "Anthropic CCAR-F Exam Guide (reference only)",
        attribution: `Anthropic CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide`,
        examDomain: domain.domainNumber,
        taskStatement: null,
        verifiedAt,
        content: lines.join("\n"),
      }),
    );
  }

  const scenarioLines = [
    `# CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Scenarios`,
    "",
    "Strict Mock Exams sample 4 of the 6 official production scenarios (60 single-select questions in 120 minutes, scaled pass 720).",
    "",
    ...Object.values(EXAM_SCENARIOS).map(
      (s) =>
        `- **${s.id} (${s.name})**: primary domains ${s.primaryDomains.join(", ")}; mapped tasks ${s.mappedTaskStatements.join(", ")}.`,
    ),
  ];
  chunks.push(
    ...chunkMarkdownDocument({
      sourceKind: "exam_guide",
      sourceKey: `exam-guide:v${ACTIVE_BLUEPRINT_VERSION}:scenarios`,
      docVersion: ACTIVE_BLUEPRINT_VERSION,
      title: `CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide — Official Scenarios`,
      url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
      license: "Anthropic CCAR-F Exam Guide (reference only)",
      attribution: `Anthropic CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide`,
      examDomain: null,
      taskStatement: null,
      verifiedAt,
      content: scenarioLines.join("\n"),
    }),
  );

  // Optional external Exam Guide markdown directory (VPS-only, strictly outside Git).
  if (examGuideDir?.trim()) {
    assertDocsDirOutsideRepo(examGuideDir, repoRoot);
    for (const filePath of listDocFilesRecursive(examGuideDir)) {
      const rel = path.relative(examGuideDir, filePath).replace(/\\/g, "/");
      const content = fs.readFileSync(filePath, "utf8");
      chunks.push(
        ...chunkMarkdownDocument({
          sourceKind: "exam_guide",
          sourceKey: `exam-guide-file:v${ACTIVE_BLUEPRINT_VERSION}:${rel}`,
          docVersion: ACTIVE_BLUEPRINT_VERSION,
          title: `CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide — ${path.basename(rel, path.extname(rel))}`,
          url: OFFICIAL_EXAM_GUIDE_V1_2_URL,
          license: "Anthropic CCAR-F Exam Guide (VPS-only cache)",
          attribution: `Anthropic CCAR-F v${ACTIVE_BLUEPRINT_VERSION} Exam Guide`,
          examDomain: null,
          taskStatement: null,
          verifiedAt,
          content,
        }),
      );
    }
  }

  return chunks;
}

function buildCachedDocsChunks(
  cachedDocsDir: string,
  repoRoot: string,
  fallbackVerifiedAt: string,
): RagChunkInput[] {
  assertDocsDirOutsideRepo(cachedDocsDir, repoRoot);
  if (!fs.existsSync(cachedDocsDir)) {
    throw new Error(`RAG_CACHED_DOCS_DIR does not exist: ${cachedDocsDir}`);
  }

  const manifestPath = path.join(cachedDocsDir, "manifest.json");
  const manifest = fs.existsSync(manifestPath)
    ? CachedDocsManifestSchema.parse(JSON.parse(fs.readFileSync(manifestPath, "utf8")))
    : CachedDocsManifestSchema.parse({ verifiedAt: fallbackVerifiedAt });

  const chunks: RagChunkInput[] = [];
  for (const filePath of listDocFilesRecursive(cachedDocsDir)) {
    const rel = path.relative(cachedDocsDir, filePath).replace(/\\/g, "/");
    const entry = manifest.files[rel];
    const content = fs.readFileSync(filePath, "utf8");
    const safeUrl = sanitizeCitationUrl(entry?.url);

    chunks.push(
      ...chunkMarkdownDocument({
        sourceKind: "cached_official_docs",
        sourceKey: `cached-docs:${rel}`,
        docVersion: entry?.docVersion ?? manifest.docVersion,
        title: entry?.title ?? path.basename(rel, path.extname(rel)),
        url: safeUrl,
        license: manifest.license,
        attribution: manifest.attribution,
        examDomain: entry?.examDomain ?? null,
        taskStatement: entry?.taskStatement ?? null,
        verifiedAt: entry?.verifiedAt ?? manifest.verifiedAt,
        content,
      }),
    );
  }
  return chunks;
}

async function loadAssessmentItemFingerprints(
  curriculumRootDir: string,
): Promise<ForbiddenFingerprints> {
  const fullDataset = await loadFullCurriculum(curriculumRootDir);
  const texts: string[] = [];

  for (const item of fullDataset.items) {
    texts.push(item.stem);
    texts.push(item.options.A, item.options.B, item.options.C, item.options.D);
    const key = fullDataset.keyByItemId.get(item.itemId);
    if (key) {
      texts.push(key.winningRationale);
      texts.push(
        key.distractorRationales.A,
        key.distractorRationales.B,
        key.distractorRationales.C,
        key.distractorRationales.D,
      );
    }
  }
  return buildForbiddenFingerprints(texts);
}

export interface IngestCuratedRagOptions {
  readonly db: AppDb;
  readonly repoRoot?: string;
  readonly curriculumRootDir?: string;
  readonly cachedDocsDir?: string;
  readonly examGuideDir?: string;
  readonly embedder?: (texts: string[]) => Promise<number[][]>;
  readonly embeddingModel?: string;
  readonly verifiedAt?: string;
  readonly dryRun?: boolean;
}

export interface IngestCuratedRagResult {
  readonly summaries: readonly IngestRagSourceResult[];
  readonly dryRun: boolean;
}

/**
 * Ingests Intercept's four curated non-assessment sources into `rag_chunks`:
 *  1. `exam_guide` (CCAR-F v1.2 blueprint + optional external Exam Guide markdown dir)
 *  2. `cached_official_docs` (VPS-only external dir — skipped & NOT pruned if omitted)
 *  3. `lesson_prose` + `runtime_note` (public Lesson MDX + dated Runtime Notes only)
 *  4. `misconception` (public Misconception titles & remediation hints only)
 *
 * Loads Assessment Item texts strictly in memory as negative fingerprints so zero
 * stems, options, rationales, or keys can ever enter `rag_chunks`.
 */
export async function ingestAllCuratedRagSources(
  options: IngestCuratedRagOptions,
): Promise<IngestCuratedRagResult> {
  const repoRoot = options.repoRoot ?? process.cwd();
  const curriculumRootDir = options.curriculumRootDir ?? path.resolve(repoRoot, "src/curriculum");
  const verifiedAt = options.verifiedAt ?? new Date().toISOString().slice(0, 10);

  // Validate external directory safety BEFORE loading or writing anything.
  if (options.cachedDocsDir?.trim()) {
    assertDocsDirOutsideRepo(options.cachedDocsDir, repoRoot);
  }
  if (options.examGuideDir?.trim()) {
    assertDocsDirOutsideRepo(options.examGuideDir, repoRoot);
  }

  // Strictly public dataset for content; full dataset strictly for negative leakage fingerprints.
  const publicDataset = await loadPublicCurriculum(curriculumRootDir);
  const forbiddenFingerprints = await loadAssessmentItemFingerprints(curriculumRootDir);

  const batches: Array<{ sourceKind: RagSourceKind; chunks: RagChunkInput[] }> = [];

  // (a) CCAR-F v1.2 Exam Guide
  batches.push({
    sourceKind: "exam_guide",
    chunks: buildExamGuideChunks(options.examGuideDir, repoRoot, verifiedAt),
  });

  // (b) VPS-only cached official Anthropic/Claude Code/Agent SDK/MCP docs
  if (options.cachedDocsDir?.trim()) {
    batches.push({
      sourceKind: "cached_official_docs",
      chunks: buildCachedDocsChunks(options.cachedDocsDir, repoRoot, verifiedAt),
    });
  }

  // (c) Public Lesson prose + dated Runtime Notes
  const lessonProseChunks: RagChunkInput[] = [];
  const runtimeNoteChunks: RagChunkInput[] = [];
  for (const lesson of publicDataset.lessons) {
    const examDomain = domainStringToNumber(lesson.examDomain);
    lessonProseChunks.push(
      ...chunkMarkdownDocument({
        sourceKind: "lesson_prose",
        sourceKey: `lesson:${lesson.lessonId}`,
        docVersion: lesson.blueprintVersion,
        title: `Lesson ${lesson.lessonId}: ${lesson.title}`,
        url: null,
        license: "Intercept Curriculum (first-party)",
        attribution: "Intercept",
        examDomain,
        taskStatement: lesson.taskStatementId ?? null,
        verifiedAt,
        content: `${lesson.lessonMdx}\n\n## Simpler View\n\n${lesson.simplerViewMdx}`,
      }),
    );

    for (const note of lesson.runtimeNotes) {
      const safeSourceUrl = sanitizeCitationUrl(note.sourceUrl);
      runtimeNoteChunks.push(
        buildSingleRagChunk({
          sourceKind: "runtime_note",
          sourceKey: `runtime-note:${note.id}`,
          docVersion: note.examBlueprintVersion,
          title: `Runtime Note ${note.id}: ${note.title}`,
          url: safeSourceUrl,
          license: "Intercept Runtime Note (cited to official primary source)",
          attribution: "Intercept Runtime Note",
          examDomain,
          taskStatement: note.affectedTaskStatements?.[0] ?? null,
          headingPath: `Runtime Notes > ${note.id}`,
          contextPrefix: `[Runtime Note ${note.id} | verified ${note.verifiedAt} | strictly excluded from exam grading]`,
          body: `Exam Canon (v${note.examBlueprintVersion}): ${note.examTruth}\n\nLive Runtime: ${note.runtimeBehavior}`,
          verifiedAt: note.verifiedAt,
        }),
      );
    }
  }
  batches.push({ sourceKind: "lesson_prose", chunks: lessonProseChunks });
  batches.push({ sourceKind: "runtime_note", chunks: runtimeNoteChunks });

  // (d) Public Misconception titles & remediation hints
  const misconceptionChunks: RagChunkInput[] = Object.values(MISCONCEPTIONS)
    .filter((m) => m.status !== "retired")
    .map((m) =>
      buildSingleRagChunk({
        sourceKind: "misconception",
        sourceKey: `misconception:${m.code}`,
        docVersion: m.blueprintVersion,
        title: `${m.code}: ${m.title}`,
        url: null,
        license: "Intercept Curriculum (first-party)",
        attribution: "Intercept Misconception Guide",
        examDomain: domainStringToNumber(m.examDomain),
        taskStatement: null,
        headingPath: `Misconceptions > ${m.examDomain} > ${m.code}`,
        contextPrefix: `[Misconception ${m.code} | Concept ${m.conceptId} | ${m.distractorArchetype}]`,
        body: `Common trap: ${m.title}\n\nRemediation: ${m.remediationHint}`,
        verifiedAt,
      }),
    );
  batches.push({ sourceKind: "misconception", chunks: misconceptionChunks });

  // Validate ALL batches upfront before executing any DB writes.
  for (const batch of batches) {
    assertNoAssessmentItemLeakage(batch.chunks, forbiddenFingerprints);
  }

  if (options.dryRun) {
    return {
      dryRun: true,
      summaries: batches.map((b) => ({
        sourceKind: b.sourceKind,
        inserted: 0,
        updated: 0,
        skipped: b.chunks.length,
        pruned: 0,
        embedded: 0,
      })),
    };
  }

  const summaries: IngestRagSourceResult[] = [];
  for (const batch of batches) {
    const result = await ingestRagChunksForSource(options.db, {
      sourceKind: batch.sourceKind,
      chunks: batch.chunks,
      embedder: options.embedder,
      embeddingModel: options.embeddingModel ?? RAG_EMBEDDING_MODEL,
      forbiddenFingerprints,
    });
    summaries.push(result);
  }

  return { dryRun: false, summaries };
}
