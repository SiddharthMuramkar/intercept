export interface DocSearchInput {
  objective: string;
  searchQueries: string[];
  sessionId: string;
  signal?: AbortSignal;
}

export interface DocSearchItem {
  url: string;
  title: string;
  excerpts: string[];
  publishDate?: string | null;
}

export interface DocSearchResult {
  results: DocSearchItem[];
  httpStatus: number;
  latencyMs: number;
}

export interface DocExtractInput {
  urls: string[];
  objective?: string;
  sessionId: string;
  signal?: AbortSignal;
}

export interface DocExtractItem {
  url: string;
  title?: string | null;
  excerpts?: string[];
  fullContent?: string | null;
}

export interface DocExtractError {
  url: string;
  errorType: string;
  message?: string;
}

export interface DocExtractResult {
  results: DocExtractItem[];
  errors: DocExtractError[];
  httpStatus: number;
  latencyMs: number;
}

export interface SearchPort {
  searchOfficialDocs(input: DocSearchInput): Promise<DocSearchResult>;
  readDocPages(input: DocExtractInput): Promise<DocExtractResult>;
}
