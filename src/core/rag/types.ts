export const RAG_SOURCE_KINDS = [
  "exam_guide",
  "cached_official_docs",
  "lesson_prose",
  "runtime_note",
  "misconception",
] as const;

export type RagSourceKind = (typeof RAG_SOURCE_KINDS)[number];

export type CitationSourceType = RagSourceKind | "live_web";

export const CITATION_BADGE_BY_SOURCE_TYPE: Readonly<Record<CitationSourceType, string>> = {
  exam_guide: "Exam Guide v1.2",
  cached_official_docs: "Cached Official Docs",
  lesson_prose: "Lesson Canon",
  runtime_note: "Runtime Note",
  misconception: "Misconception Hint",
  live_web: "Live Web",
};

export interface TutorCitation {
  readonly id: string;
  readonly sourceType: CitationSourceType;
  readonly badge: string;
  readonly title: string;
  readonly url: string | null;
  readonly verifiedAt: string;
  readonly docVersion?: string;
  readonly headingPath?: string;
}

export interface RagChunkInput {
  readonly sourceKind: RagSourceKind;
  readonly sourceKey: string;
  readonly docVersion: string;
  readonly title: string;
  readonly url: string | null;
  readonly license: string;
  readonly attribution: string;
  readonly examDomain: number | null;
  readonly taskStatement: string | null;
  readonly headingPath: string;
  readonly contextPrefix: string;
  readonly body: string;
  readonly codeIdentifiers: readonly string[];
  readonly codeIdText: string;
  readonly contentHash: string;
  readonly verifiedAt: string;
}

export interface RagChunkRecord {
  readonly id: string;
  readonly sourceKind: RagSourceKind;
  readonly sourceKey: string;
  readonly docVersion: string;
  readonly title: string;
  readonly url: string | null;
  readonly license: string;
  readonly attribution: string;
  readonly examDomain: number | null;
  readonly taskStatement: string | null;
  readonly headingPath: string;
  readonly contextPrefix: string;
  readonly body: string;
  readonly codeIdentifiers: readonly string[];
  readonly contentHash: string;
  readonly verifiedAt: string;
}

export type RagRetrievalLeg = "semantic" | "fts_en" | "fts_code" | "pg_trgm";

export interface RagHit {
  readonly chunk: RagChunkRecord;
  readonly rrfScore: number;
  readonly matchedLegs: readonly RagRetrievalLeg[];
}

export type RagSearchMode = "hybrid" | "lexical_fallback";

export interface RetrievalFallbackNotice {
  readonly scope: "embeddings" | "live_search";
  readonly message: string;
}

export interface RagRetrieveResult {
  readonly hits: readonly RagHit[];
  readonly citations: readonly TutorCitation[];
  readonly mode: RagSearchMode;
  readonly fallbackNotice: RetrievalFallbackNotice | null;
}

export interface RagRetrieverPort {
  retrieve(
    query: string,
    options?: {
      readonly examDomain?: number | null;
      readonly limit?: number;
      readonly signal?: AbortSignal;
    },
  ): Promise<RagRetrieveResult>;
}

/** Compact local RAG passage injected strictly into the latest Learner turn tail. */
export interface RagPromptChunk {
  readonly sourceBadge: string;
  readonly title: string;
  readonly headingPath?: string;
  readonly url?: string | null;
  readonly verifiedAt: string;
  readonly excerpt: string;
}
