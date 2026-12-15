// covers: FR-011, FR-012 (abstention threshold), docs/architecture/05-rag-pipeline.md
import { describe, expect, it } from "vitest";
import { PolicyNotIndexedError, PolicyRetriever, type Reranker } from "../../src";
import { InMemoryPolicyIndex, KeywordEmbedder } from "../support/in-memory-policy-index";
import { ragFixture, testSettings } from "../support/rag-fixture";

describe("PolicyRetriever", () => {
  it("retrieves the most relevant section from the latest version", async () => {
    const { retriever } = await ragFixture();

    const result = await retriever.retrieve("minimum debt service coverage ratio DSCR");

    expect(result.policyVersion).toBe("2026.1");
    expect(result.covered).toBe(true);
    expect(result.chunks[0]?.chunk.sectionId).toBe("4.2");
    expect(result.chunks.length).toBeLessThanOrEqual(testSettings.topK);
  });

  it("does not cover queries below the similarity threshold", async () => {
    const { retriever } = await ragFixture();

    const result = await retriever.retrieve("best pizza recipe in naples");

    expect(result).toMatchObject({ covered: false, chunks: [] });
    expect(result.bestSimilarity).toBeLessThan(testSettings.minSimilarity);
  });

  it("applies the reranker to the fused candidates", async () => {
    const { embedder, index } = await ragFixture();
    const reverse: Reranker = { rerank: async (_q, c) => [...c].reverse() };
    const retriever = new PolicyRetriever({
      embedder,
      index,
      settings: testSettings,
      reranker: reverse,
    });

    const result = await retriever.retrieve("minimum debt service coverage ratio DSCR");

    expect(result.chunks[0]?.chunk.sectionId).not.toBe("4.2");
  });

  it("fails clearly when no policy has been ingested", async () => {
    const retriever = new PolicyRetriever({
      embedder: new KeywordEmbedder(),
      index: new InMemoryPolicyIndex(),
      settings: testSettings,
    });

    await expect(retriever.retrieve("anything")).rejects.toBeInstanceOf(PolicyNotIndexedError);
  });
});
