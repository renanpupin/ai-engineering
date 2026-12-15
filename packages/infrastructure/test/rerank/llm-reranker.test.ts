// covers: docs/concepts/03-retrieval/reranking.md, M-R04
import { join } from "node:path";
import type { ScoredChunk } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { FakeLLMProvider, FilePromptRegistry, LLMReranker } from "../../src";

const prompts = new FilePromptRegistry(
  join(import.meta.dirname, "..", "..", "..", "..", "prompts"),
);
const candidate = (id: string): ScoredChunk => ({
  chunk: {
    chunkId: id,
    policyVersion: "v",
    sectionId: id,
    sectionTitle: id,
    content: `text ${id}`,
    tokenCount: 2,
  },
  score: 0.5,
});

describe("LLMReranker", () => {
  it("reorders candidates by the model's relevance scores", async () => {
    const llm = new FakeLLMProvider(
      () => '{"scores":[{"index":0,"score":2},{"index":1,"score":9}]}',
    );
    const reranker = new LLMReranker({ llm, prompts, promptRef: "retrieval.rerank@1.0.0" });

    const result = await reranker.rerank("query", [candidate("4.2"), candidate("6.3")]);

    expect(result.map((r) => [r.chunk.sectionId, r.score])).toEqual([
      ["6.3", 0.9],
      ["4.2", 0.2],
    ]);
    expect(llm.requests[0]?.promptRef).toBe("retrieval.rerank@1.0.0");
  });

  it("scores candidates the model omitted as zero", async () => {
    const llm = new FakeLLMProvider(() => '{"scores":[{"index":1,"score":4}]}');
    const reranker = new LLMReranker({ llm, prompts, promptRef: "retrieval.rerank@1.0.0" });

    const result = await reranker.rerank("q", [candidate("a"), candidate("b")]);

    expect(result.map((r) => r.chunk.sectionId)).toEqual(["b", "a"]);
  });
});
