export type EmbeddingKind = "document" | "query";

export interface EmbedTextsResult {
  vectors: number[][];
  model: string;
  latencyMs: number;
}

export interface EmbeddingPort {
  embedTexts(
    texts: string[],
    kind: EmbeddingKind,
    options?: { timeoutMs?: number; signal?: AbortSignal },
  ): Promise<EmbedTextsResult>;
  checkHealth(timeoutMs?: number): Promise<{ healthy: boolean; latencyMs: number }>;
}
