import { z } from "zod";

/** Output of the LLM reranker: a relevance score from 0 to 10 per candidate index. */
export const RerankResult = z.object({
  scores: z.array(
    z.object({
      index: z.number().int().min(0),
      score: z.number().min(0).max(10),
    }),
  ),
});
export type RerankResult = z.infer<typeof RerankResult>;
