/**
 * Hard exclusion guard guaranteeing zero Assessment Item stems, options, rationales,
 * or answer keys EVER enter `rag_chunks`, and enforcing that VPS-only cached third-party
 * docs remain strictly outside the public Git working tree (ADR-0003 / ADR-0006).
 */

import path from "node:path";
import { RAG_SOURCE_KINDS, type RagChunkInput } from "./types";

const ALLOWED_SOURCE_KIND_SET = new Set<string>(RAG_SOURCE_KINDS);

const FORBIDDEN_PATH_PATTERNS: readonly RegExp[] = [
  /(?:^|[/\\])items(?:[/\\]|$)/i,
  /curriculum[/\\]keys/i,
  /(?:^|[/\\])keys(?:[/\\]|$)/i,
  /item-(?:test|drill|mock)-/i,
];

const FORBIDDEN_CONTENT_MARKERS: readonly RegExp[] = [
  /\bcorrectOption\b/,
  /\bwinningRationale\b/,
  /\bdistractorRationales\b/,
  /\bdistractorMisconceptions\b/,
  /\bitem-(?:test|drill|mock)-\d+/i,
];

export class RagExclusionError extends Error {
  readonly code:
    | "forbidden_source"
    | "forbidden_marker"
    | "assessment_item_overlap"
    | "docs_dir_in_repo";

  constructor(code: RagExclusionError["code"], message: string) {
    super(message);
    this.name = "RagExclusionError";
    this.code = code;
  }
}

function normalizeForOverlap(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const SHINGLE_WORD_COUNT = 16;

export interface ForbiddenFingerprints {
  readonly shingles: ReadonlySet<string>;
  readonly fullTexts: readonly string[];
}

/**
 * Builds normalized 16-word shingle fingerprints (plus exact normalized texts for
 * shorter entries) from Assessment Item stems, options, and server-only rationales
 * solely for in-memory leakage rejection during ingestion.
 */
export function buildForbiddenFingerprints(
  assessmentTexts: readonly string[],
): ForbiddenFingerprints {
  const shingles = new Set<string>();
  const fullTexts: string[] = [];
  for (const raw of assessmentTexts) {
    const norm = normalizeForOverlap(raw);
    const words = norm.split(" ").filter(Boolean);
    if (words.length < SHINGLE_WORD_COUNT) {
      if (words.length >= 6) {
        fullTexts.push(norm);
      }
      continue;
    }
    for (let i = 0; i <= words.length - SHINGLE_WORD_COUNT; i += 1) {
      shingles.add(words.slice(i, i + SHINGLE_WORD_COUNT).join(" "));
    }
  }
  return { shingles, fullTexts };
}

export function assertNoAssessmentItemLeakage(
  chunks: readonly RagChunkInput[],
  fingerprints: ForbiddenFingerprints,
): void {
  for (const chunk of chunks) {
    if (!ALLOWED_SOURCE_KIND_SET.has(chunk.sourceKind)) {
      throw new RagExclusionError(
        "forbidden_source",
        `Disallowed RAG sourceKind "${String(chunk.sourceKind)}" for ${chunk.sourceKey}`,
      );
    }

    const locationText = `${chunk.sourceKey} ${chunk.url ?? ""}`;
    for (const pattern of FORBIDDEN_PATH_PATTERNS) {
      if (pattern.test(locationText)) {
        throw new RagExclusionError(
          "forbidden_source",
          `RAG chunk source "${chunk.sourceKey}" matches forbidden Assessment Item / key path pattern ${pattern}`,
        );
      }
    }

    const combinedText = `${chunk.title}\n${chunk.headingPath}\n${chunk.body}`;
    for (const marker of FORBIDDEN_CONTENT_MARKERS) {
      if (marker.test(combinedText)) {
        throw new RagExclusionError(
          "forbidden_marker",
          `RAG chunk "${chunk.sourceKey}" contains forbidden Assessment Item / key marker ${marker}`,
        );
      }
    }

    if (fingerprints.shingles.size > 0 || fingerprints.fullTexts.length > 0) {
      const norm = normalizeForOverlap(combinedText);
      const words = norm.split(" ").filter(Boolean);
      for (let i = 0; i <= words.length - SHINGLE_WORD_COUNT; i += 1) {
        const shingle = words.slice(i, i + SHINGLE_WORD_COUNT).join(" ");
        if (fingerprints.shingles.has(shingle)) {
          throw new RagExclusionError(
            "assessment_item_overlap",
            `RAG chunk "${chunk.sourceKey}" overlaps forbidden Assessment Item text (matched ${SHINGLE_WORD_COUNT}-word shingle).`,
          );
        }
      }
      for (const exact of fingerprints.fullTexts) {
        if (norm.includes(exact)) {
          throw new RagExclusionError(
            "assessment_item_overlap",
            `RAG chunk "${chunk.sourceKey}" contains verbatim forbidden Assessment Item text.`,
          );
        }
      }
    }
  }
}

/** Ensures VPS-only cached third-party docs directories never live inside the Git repo tree. */
export function assertDocsDirOutsideRepo(docsDir: string, repoRoot: string): void {
  const resolvedDocs = path.resolve(docsDir);
  const resolvedRepo = path.resolve(repoRoot);
  const rel = path.relative(resolvedRepo, resolvedDocs);
  const isInsideRepo = rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  if (isInsideRepo) {
    throw new RagExclusionError(
      "docs_dir_in_repo",
      `Third-party cached docs directory "${resolvedDocs}" must stay strictly outside the Git repository (${resolvedRepo}).`,
    );
  }
}
