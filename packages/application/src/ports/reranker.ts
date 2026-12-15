import type { ScoredChunk } from "./policy-index";

/** Re-scores retrieval candidates with a stronger relevance model (reranking). */
export interface Reranker {
  rerank(query: string, candidates: readonly ScoredChunk[]): Promise<ScoredChunk[]>;
}
