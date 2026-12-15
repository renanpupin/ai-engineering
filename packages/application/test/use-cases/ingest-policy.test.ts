// covers: FR-010
import { describe, expect, it } from "vitest";
import { IngestPolicy } from "../../src";
import { InMemoryPolicyIndex, KeywordEmbedder } from "../support/in-memory-policy-index";
import { samplePolicy } from "../support/sample-policy";

describe("IngestPolicy", () => {
  it("parses, chunks, embeds in batches and indexes one policy version", async () => {
    const embedder = new KeywordEmbedder();
    const index = new InMemoryPolicyIndex();
    const ingest = new IngestPolicy({
      embedder,
      index,
      chunking: { maxTokens: 400, overlapParagraphs: 1 },
      batchSize: 3,
    });

    const result = await ingest.execute({ markdown: samplePolicy, contentSha256: "abc" });

    expect(result).toMatchObject({
      version: "2026.1",
      sections: 4,
      chunks: 4,
      embeddingModel: "keyword-test",
    });
    expect(embedder.calls.map((batch) => batch.length)).toEqual([3, 1]);
    expect(index.chunks.every((c) => c.embedding.length === embedder.dimensions)).toBe(true);
    expect(index.versions[0]).toEqual({
      version: "2026.1",
      title: "Test Policy",
      effectiveDate: "2026-01-01",
      contentSha256: "abc",
    });
  });

  it("re-ingesting a version replaces its chunks instead of duplicating them", async () => {
    const index = new InMemoryPolicyIndex();
    const ingest = new IngestPolicy({
      embedder: new KeywordEmbedder(),
      index,
      chunking: { maxTokens: 400, overlapParagraphs: 1 },
      batchSize: 8,
    });

    await ingest.execute({ markdown: samplePolicy, contentSha256: "1" });
    await ingest.execute({ markdown: samplePolicy, contentSha256: "2" });

    expect(index.chunks).toHaveLength(4);
  });
});
