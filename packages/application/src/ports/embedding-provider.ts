/** What a text is embedded for; some models (e.g. nomic-embed-text) use different prefixes. */
export type EmbeddingPurpose = "document" | "query";

/** Port to an embedding model (docs/concepts/01-llm-fundamentals/embeddings.md). */
export interface EmbeddingProvider {
  /** Recorded with every stored vector: vectors from different models must never be mixed. */
  readonly model: string;
  readonly dimensions: number;
  embed(texts: readonly string[], purpose: EmbeddingPurpose): Promise<number[][]>;
}
