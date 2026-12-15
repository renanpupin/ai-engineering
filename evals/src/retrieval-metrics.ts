/**
 * Retrieval metrics (specs/metrics.md M-R01–M-R03, docs/concepts/02-prompt-and-context/context-evaluation.md).
 * Inputs are the section ids of the retrieved chunks, best first, and the expected section ids.
 */
export interface QueryMetrics {
  /** M-R01: share of expected sections present in the top-k. */
  readonly recall: number;
  /** M-R02: share of top-k chunks that belong to an expected section. */
  readonly precision: number;
  /** M-R03 per query: 1 / rank of the first relevant chunk, 0 when none. */
  readonly reciprocalRank: number;
}

export function queryMetrics(
  retrieved: readonly string[],
  expected: readonly string[],
): QueryMetrics {
  const want = new Set(expected);
  const relevant = retrieved.map((id) => want.has(id));
  const found = new Set(retrieved.filter((id) => want.has(id)));
  const firstHit = relevant.indexOf(true);
  return {
    recall: want.size === 0 ? 0 : found.size / want.size,
    precision: retrieved.length === 0 ? 0 : relevant.filter(Boolean).length / retrieved.length,
    reciprocalRank: firstHit === -1 ? 0 : 1 / (firstHit + 1),
  };
}

export interface AggregateMetrics {
  readonly recallAtK: number;
  readonly precisionAtK: number;
  readonly mrr: number;
}

export function aggregate(perQuery: readonly QueryMetrics[]): AggregateMetrics {
  const mean = (pick: (m: QueryMetrics) => number) =>
    perQuery.length === 0 ? 0 : perQuery.reduce((sum, m) => sum + pick(m), 0) / perQuery.length;
  return {
    recallAtK: mean((m) => m.recall),
    precisionAtK: mean((m) => m.precision),
    mrr: mean((m) => m.reciprocalRank),
  };
}

export interface Gate {
  readonly metric: string;
  readonly value: number;
  readonly target: number;
  readonly passed: boolean;
}

export const gate = (metric: string, value: number, target: number): Gate => ({
  metric,
  value,
  target,
  passed: value >= target,
});
