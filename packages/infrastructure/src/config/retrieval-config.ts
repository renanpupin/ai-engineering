import type { ChunkingSettings, RetrievalSettings } from "@lumen/application";
import { z } from "zod";
import { loadYaml } from "./load-yaml";

/** `config/retrieval.yaml` (ADR-0014). */
export const RetrievalConfig = z.object({
  version: z.number().int(),
  embedding: z.object({
    provider: z.enum(["ollama", "hashing"]),
    model: z.string(),
    dimensions: z.number().int().positive(),
    batch_size: z.number().int().positive(),
    prefixes: z.object({ document: z.string(), query: z.string() }).partial().optional(),
  }),
  chunking: z.object({
    max_tokens: z.number().int().min(50),
    overlap_paragraphs: z.number().int().min(0),
  }),
  search: z.object({
    candidates_per_retriever: z.number().int().positive(),
    rrf_k: z.number().positive(),
    top_k: z.number().int().positive(),
    min_similarity: z.number().min(-1).max(1),
  }),
  rerank: z.object({
    enabled: z.boolean(),
    prompt: z.string(),
  }),
});
export type RetrievalConfig = z.infer<typeof RetrievalConfig>;

export const loadRetrievalConfig = (path: string) => loadYaml(path, RetrievalConfig);

export const chunkingSettings = (c: RetrievalConfig): ChunkingSettings => ({
  maxTokens: c.chunking.max_tokens,
  overlapParagraphs: c.chunking.overlap_paragraphs,
});

export const retrievalSettings = (c: RetrievalConfig): RetrievalSettings => ({
  candidatesPerRetriever: c.search.candidates_per_retriever,
  rrfK: c.search.rrf_k,
  topK: c.search.top_k,
  minSimilarity: c.search.min_similarity,
});
