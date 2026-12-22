/**
 * Citation normalization, deduplication, and Zod schema validation.
 * Browser-safe (zero `node:*` imports).
 */

import { z } from "zod";
import { sanitizeCitationUrl } from "./allowlist";
import { CITATION_BADGE_BY_SOURCE_TYPE, type RagChunkRecord, type TutorCitation } from "./types";

export const TutorCitationSchema = z.object({
  id: z.string().min(1),
  sourceType: z.enum([
    "exam_guide",
    "cached_official_docs",
    "lesson_prose",
    "runtime_note",
    "misconception",
    "live_web",
  ]),
  badge: z.string().min(1),
  title: z.string().min(1),
  url: z.string().nullable(),
  verifiedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  docVersion: z.string().optional(),
  headingPath: z.string().optional(),
});

export function parseStoredCitations(raw: unknown): TutorCitation[] {
  if (!Array.isArray(raw)) return [];
  const out: TutorCitation[] = [];
  for (const item of raw) {
    const parsed = TutorCitationSchema.safeParse(item);
    if (!parsed.success) continue;
    out.push({
      ...parsed.data,
      url: sanitizeCitationUrl(parsed.data.url),
    });
  }
  return deduplicateCitations(out);
}

export function deduplicateCitations(citations: readonly TutorCitation[]): TutorCitation[] {
  const seen = new Set<string>();
  const out: TutorCitation[] = [];
  for (const citation of citations) {
    const key = citation.url
      ? `${citation.sourceType}:${citation.url}`
      : `${citation.sourceType}:${citation.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      ...citation,
      url: sanitizeCitationUrl(citation.url),
    });
  }
  return out;
}

export function buildCitationsFromChunks(chunks: readonly RagChunkRecord[]): TutorCitation[] {
  return deduplicateCitations(
    chunks.map((chunk) => ({
      id: chunk.sourceKey,
      sourceType: chunk.sourceKind,
      badge: CITATION_BADGE_BY_SOURCE_TYPE[chunk.sourceKind],
      title: chunk.title,
      url: sanitizeCitationUrl(chunk.url),
      verifiedAt: chunk.verifiedAt,
      docVersion: chunk.docVersion,
      headingPath: chunk.headingPath,
    })),
  );
}

export interface WebCitationCandidate {
  readonly url: string;
  readonly title?: string | null;
  readonly publishDate?: string | null;
}

export function buildCitationsFromWebItems(
  items: readonly WebCitationCandidate[],
  verifiedAtDate: string,
): TutorCitation[] {
  const citations: TutorCitation[] = [];
  for (const item of items) {
    const safeUrl = sanitizeCitationUrl(item.url);
    if (!safeUrl) continue;
    const title = item.title?.trim() || safeUrl;
    citations.push({
      id: `live:${safeUrl}`,
      sourceType: "live_web",
      badge: CITATION_BADGE_BY_SOURCE_TYPE.live_web,
      title,
      url: safeUrl,
      verifiedAt: verifiedAtDate,
    });
  }
  return deduplicateCitations(citations);
}
