import type { EmbeddingProvider, EmbeddingPurpose } from "@lumen/application";
import { z } from "zod";
import { type FetchFn, postJson } from "../llm/http";

const EmbedResponse = z.object({ embeddings: z.array(z.array(z.number())) });

/** Embeddings from a local Ollama model, e.g. `nomic-embed-text` (768 dimensions). */
export class OllamaEmbedder implements EmbeddingProvider {
  constructor(
    private readonly options: {
      baseUrl: string;
      model: string;
      dimensions: number;
      timeoutMs: number;
      /** Task prefixes, e.g. nomic-embed-text: "search_document: " / "search_query: ". */
      prefixes?: { document?: string; query?: string };
      fetch?: FetchFn;
    },
  ) {}

  get model() {
    return this.options.model;
  }

  get dimensions() {
    return this.options.dimensions;
  }

  async embed(texts: readonly string[], purpose: EmbeddingPurpose): Promise<number[][]> {
    if (texts.length === 0) return [];
    const prefix = this.options.prefixes?.[purpose] ?? "";
    const json = await postJson(
      this.options.fetch ?? fetch,
      `${this.options.baseUrl.replace(/\/$/, "")}/api/embed`,
      { model: this.options.model, input: texts.map((t) => prefix + t) },
      { timeoutMs: this.options.timeoutMs, target: `ollama/${this.options.model}` },
    );
    const { embeddings } = EmbedResponse.parse(json);
    const wrong = embeddings.find((e) => e.length !== this.options.dimensions);
    if (wrong) {
      throw new Error(
        `Model ${this.options.model} returned ${wrong.length} dimensions; config expects ${this.options.dimensions}.`,
      );
    }
    return embeddings;
  }
}
