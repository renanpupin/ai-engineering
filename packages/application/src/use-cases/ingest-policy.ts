import type { EmbeddingProvider } from "../ports/embedding-provider";
import type { EmbeddedChunk, PolicyIndex } from "../ports/policy-index";
import {
  type ChunkingSettings,
  chunkPolicy,
  parsePolicyMarkdown,
} from "../retrieval/markdown-policy";

export interface IngestPolicyInput {
  readonly markdown: string;
  /** Computed by the caller, so the application layer stays free of I/O (ADR-0003). */
  readonly contentSha256: string;
}

export interface IngestPolicyOutput {
  readonly version: string;
  readonly sections: number;
  readonly chunks: number;
  readonly tokens: number;
  readonly embeddingModel: string;
}

/** Ingestion pipeline: parse → chunk → embed → index (FR-010). */
export class IngestPolicy {
  constructor(
    private readonly deps: {
      readonly embedder: EmbeddingProvider;
      readonly index: PolicyIndex;
      readonly chunking: ChunkingSettings;
      readonly batchSize: number;
    },
  ) {}

  async execute(input: IngestPolicyInput): Promise<IngestPolicyOutput> {
    const { embedder, index, chunking, batchSize } = this.deps;
    const doc = parsePolicyMarkdown(input.markdown);
    const chunks = chunkPolicy(doc, chunking);

    const embedded: EmbeddedChunk[] = [];
    for (let i = 0; i < chunks.length; i += batchSize) {
      const batch = chunks.slice(i, i + batchSize);
      const vectors = await embedder.embed(
        batch.map((c) => c.content),
        "document",
      );
      if (vectors.length !== batch.length)
        throw new Error("Embedding count does not match chunk count.");
      embedded.push(...batch.map((chunk, j) => ({ ...chunk, embedding: vectors[j] ?? [] })));
    }

    await index.replaceVersion(
      {
        version: doc.version,
        title: doc.title,
        effectiveDate: doc.effectiveDate,
        contentSha256: input.contentSha256,
      },
      embedded,
      embedder.model,
    );
    return {
      version: doc.version,
      sections: doc.sections.length,
      chunks: chunks.length,
      tokens: chunks.reduce((sum, c) => sum + c.tokenCount, 0),
      embeddingModel: embedder.model,
    };
  }
}
