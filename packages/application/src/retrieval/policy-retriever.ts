import { ApplicationError } from "../errors";
import type { EmbeddingProvider } from "../ports/embedding-provider";
import type { PolicyIndex, ScoredChunk } from "../ports/policy-index";
import type { Reranker } from "../ports/reranker";
import { reciprocalRankFusion } from "./rrf";

export interface RetrievalSettings {
  readonly candidatesPerRetriever: number;
  readonly rrfK: number;
  readonly topK: number;
  /** Below this best cosine similarity the policy is considered not to cover the query. */
  readonly minSimilarity: number;
}

export interface RetrievalResult {
  readonly policyVersion: string;
  /** false → nothing relevant enough; callers must abstain (FR-012). */
  readonly covered: boolean;
  readonly chunks: readonly ScoredChunk[];
  readonly bestSimilarity: number;
}

export class PolicyNotIndexedError extends ApplicationError {
  readonly code = "policy_not_indexed";
}

/**
 * Hybrid retrieval (docs/architecture/05-rag-pipeline.md): vector + full-text search,
 * fused with RRF, optionally reranked, gated by a relevance threshold.
 */
export class PolicyRetriever {
  constructor(
    private readonly deps: {
      readonly embedder: EmbeddingProvider;
      readonly index: PolicyIndex;
      readonly settings: RetrievalSettings;
      readonly reranker?: Reranker;
    },
  ) {}

  async retrieve(query: string, version?: string): Promise<RetrievalResult> {
    const { embedder, index, settings, reranker } = this.deps;
    const policyVersion = version ?? (await index.latestVersion());
    if (!policyVersion) {
      throw new PolicyNotIndexedError("No policy is indexed. Run the policy ingestion first.");
    }

    const [embedding] = await embedder.embed([query], "query");
    if (!embedding) throw new Error("Embedding provider returned no vector.");
    const [byVector, byText] = await Promise.all([
      index.searchByVector(embedding, policyVersion, settings.candidatesPerRetriever),
      index.searchByText(query, policyVersion, settings.candidatesPerRetriever),
    ]);

    const bestSimilarity = byVector[0]?.score ?? 0;
    if (bestSimilarity < settings.minSimilarity) {
      return { policyVersion, covered: false, chunks: [], bestSimilarity };
    }

    const fused = reciprocalRankFusion([byVector, byText], settings.rrfK);
    const ranked = reranker
      ? await reranker.rerank(query, fused.slice(0, settings.candidatesPerRetriever))
      : fused;
    return { policyVersion, covered: true, chunks: ranked.slice(0, settings.topK), bestSimilarity };
  }
}
