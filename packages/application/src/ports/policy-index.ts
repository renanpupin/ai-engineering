/** A retrievable piece of a policy section (FR-010). */
export interface PolicyChunk {
  readonly chunkId: string;
  readonly policyVersion: string;
  readonly sectionId: string;
  readonly sectionTitle: string;
  readonly content: string;
  readonly tokenCount: number;
}

export interface EmbeddedChunk extends PolicyChunk {
  readonly embedding: readonly number[];
}

export interface PolicyVersionInfo {
  readonly version: string;
  readonly title: string;
  readonly effectiveDate: string;
  readonly contentSha256: string;
}

export interface ScoredChunk {
  readonly chunk: PolicyChunk;
  /** Retriever-specific: cosine similarity, text rank, fused or reranked score. */
  readonly score: number;
}

/** Port to the policy search index (pgvector in production, ADR-0007). */
export interface PolicyIndex {
  /** Atomically replaces all chunks of one policy version. Other versions stay queryable. */
  replaceVersion(
    info: PolicyVersionInfo,
    chunks: readonly EmbeddedChunk[],
    embeddingModel: string,
  ): Promise<void>;
  /** Most recent version by effective date, or null when nothing is indexed. */
  latestVersion(): Promise<string | null>;
  /** Nearest chunks by cosine similarity (score in [−1, 1], higher is closer). */
  searchByVector(
    embedding: readonly number[],
    version: string,
    limit: number,
  ): Promise<ScoredChunk[]>;
  /** Full-text (keyword) matches, best first. */
  searchByText(query: string, version: string, limit: number): Promise<ScoredChunk[]>;
}
