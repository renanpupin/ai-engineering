import type { EmbeddingProvider } from "@lumen/application";
import type { RetrievalConfig } from "../config/retrieval-config";
import { HashingEmbedder } from "./hashing-embedder";
import { OllamaEmbedder } from "./ollama-embedder";

/** Builds the embedder selected in `config/retrieval.yaml`. */
export function createEmbedder(
  config: RetrievalConfig,
  options: { ollamaBaseUrl: string; timeoutMs?: number },
): EmbeddingProvider {
  const { embedding } = config;
  if (embedding.provider === "hashing") return new HashingEmbedder(embedding.dimensions);
  return new OllamaEmbedder({
    baseUrl: options.ollamaBaseUrl,
    model: embedding.model,
    dimensions: embedding.dimensions,
    timeoutMs: options.timeoutMs ?? 60_000,
    ...(embedding.prefixes ? { prefixes: embedding.prefixes } : {}),
  });
}
