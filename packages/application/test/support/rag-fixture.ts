import { IngestPolicy, PolicyRetriever, type RetrievalSettings } from "../../src";
import { InMemoryPolicyIndex, KeywordEmbedder } from "./in-memory-policy-index";
import { samplePolicy } from "./sample-policy";

export const testSettings: RetrievalSettings = {
  candidatesPerRetriever: 10,
  rrfK: 60,
  topK: 3,
  minSimilarity: 0.3,
};

/** An index with the sample policy ingested, and a retriever over it. */
export async function ragFixture(settings: RetrievalSettings = testSettings) {
  const embedder = new KeywordEmbedder();
  const index = new InMemoryPolicyIndex();
  await new IngestPolicy({
    embedder,
    index,
    chunking: { maxTokens: 400, overlapParagraphs: 1 },
    batchSize: 2,
  }).execute({ markdown: samplePolicy, contentSha256: "sha" });
  const retriever = new PolicyRetriever({ embedder, index, settings });
  return { embedder, index, retriever };
}
