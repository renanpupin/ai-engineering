import type { EmbeddingProvider } from "@lumen/application";

const STOPWORDS = new Set(
  "a an and are as at be by for from has in is it of on or that the this to was were will with what which who how".split(
    " ",
  ),
);

/**
 * Deterministic, offline embedder using feature hashing of word unigrams and bigrams.
 * No semantic understanding: it exists for tests, CI and running without a model server.
 * Never mix its vectors with a real model's (the model name is stored with each vector).
 */
export class HashingEmbedder implements EmbeddingProvider {
  readonly model = "hashing-v1";

  constructor(readonly dimensions = 768) {}

  async embed(texts: readonly string[], _purpose?: unknown): Promise<number[][]> {
    return texts.map((text) => this.vector(text));
  }

  private vector(text: string): number[] {
    const v = new Array<number>(this.dimensions).fill(0);
    const tokens = (text.toLowerCase().match(/[a-z0-9]+(?:\.[0-9]+)?/g) ?? []).filter(
      (t) => !STOPWORDS.has(t),
    );
    const features = [...tokens, ...tokens.slice(1).map((t, i) => `${tokens[i]} ${t}`)];
    for (const feature of features) {
      const h = fnv1a(feature);
      const index = h % this.dimensions;
      v[index] = (v[index] ?? 0) + ((h >>> 16) & 1 ? 1 : -1);
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  }
}

function fnv1a(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}
