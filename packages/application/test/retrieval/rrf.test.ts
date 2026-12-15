// covers: docs/concepts/03-retrieval/hybrid-search.md
import { describe, expect, it } from "vitest";
import { type PolicyChunk, reciprocalRankFusion } from "../../src";

const chunk = (id: string): PolicyChunk => ({
  chunkId: id,
  policyVersion: "v",
  sectionId: id,
  sectionTitle: id,
  content: id,
  tokenCount: 1,
});
const ranked = (...ids: string[]) => ids.map((id, i) => ({ chunk: chunk(id), score: 100 - i }));

describe("reciprocalRankFusion", () => {
  it("ranks items found by both retrievers above items found by one", () => {
    const fused = reciprocalRankFusion([ranked("a", "b", "c"), ranked("c", "d")], 60);

    expect(fused.map((r) => r.chunk.chunkId)).toEqual(["c", "a", "b", "d"]);
  });

  it("uses ranks, not raw scores", () => {
    const vector = [{ chunk: chunk("a"), score: 0.9 }];
    const text = [{ chunk: chunk("b"), score: 1000 }];

    const fused = reciprocalRankFusion([vector, text], 60);

    expect(fused[0]?.score).toBeCloseTo(fused[1]?.score ?? 0);
  });
});
