import type { ScoredChunk } from "../ports/policy-index";

/**
 * Reciprocal Rank Fusion: merges ranked lists using ranks only (score = Σ 1 / (k + rank)),
 * so scores from different retrievers never need to be normalized (hybrid search).
 */
export function reciprocalRankFusion(
  lists: readonly (readonly ScoredChunk[])[],
  k = 60,
): ScoredChunk[] {
  const fused = new Map<string, ScoredChunk>();
  for (const list of lists) {
    list.forEach((item, rank) => {
      const previous = fused.get(item.chunk.chunkId)?.score ?? 0;
      fused.set(item.chunk.chunkId, { chunk: item.chunk, score: previous + 1 / (k + rank + 1) });
    });
  }
  return [...fused.values()].sort((a, b) => b.score - a.score);
}
