import type {
  EmbeddedChunk,
  EmbeddingProvider,
  PolicyIndex,
  PolicyVersionInfo,
  ScoredChunk,
} from "../../src";

const DIMENSIONS = 64;
const words = (text: string) => text.toLowerCase().match(/[a-z0-9.]+/g) ?? [];

/** Deterministic bag-of-words embedder: shared words → higher cosine similarity. */
export class KeywordEmbedder implements EmbeddingProvider {
  readonly model = "keyword-test";
  readonly dimensions = DIMENSIONS;
  readonly calls: string[][] = [];

  async embed(texts: readonly string[], _purpose?: unknown): Promise<number[][]> {
    this.calls.push([...texts]);
    return texts.map((text) => {
      const v = new Array<number>(DIMENSIONS).fill(0);
      for (const w of words(text)) {
        let h = 0;
        for (const ch of w) h = (h * 31 + ch.charCodeAt(0)) % DIMENSIONS;
        v[h] = (v[h] ?? 0) + 1;
      }
      const norm = Math.hypot(...v) || 1;
      return v.map((x) => x / norm);
    });
  }
}

const cosine = (a: readonly number[], b: readonly number[]) =>
  a.reduce((sum, x, i) => sum + x * (b[i] ?? 0), 0);

/** PolicyIndex double with cosine search and word-overlap text search. */
export class InMemoryPolicyIndex implements PolicyIndex {
  readonly versions: PolicyVersionInfo[] = [];
  chunks: EmbeddedChunk[] = [];

  async replaceVersion(info: PolicyVersionInfo, chunks: readonly EmbeddedChunk[]): Promise<void> {
    this.chunks = [...this.chunks.filter((c) => c.policyVersion !== info.version), ...chunks];
    this.versions.push(info);
  }

  async latestVersion(): Promise<string | null> {
    const sorted = [...this.versions].sort((a, b) =>
      b.effectiveDate.localeCompare(a.effectiveDate),
    );
    return sorted[0]?.version ?? null;
  }

  async searchByVector(
    embedding: readonly number[],
    version: string,
    limit: number,
  ): Promise<ScoredChunk[]> {
    return this.inVersion(version)
      .map((c) => ({ chunk: c, score: cosine(embedding, c.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async searchByText(query: string, version: string, limit: number): Promise<ScoredChunk[]> {
    const terms = new Set(words(query));
    return this.inVersion(version)
      .map((c) => ({ chunk: c, score: words(c.content).filter((w) => terms.has(w)).length }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  private inVersion(version: string) {
    return this.chunks.filter((c) => c.policyVersion === version);
  }
}
