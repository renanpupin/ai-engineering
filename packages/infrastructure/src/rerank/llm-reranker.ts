import {
  completeStructured,
  type LLMProvider,
  type PromptRegistry,
  type Reranker,
  renderPrompt,
  type ScoredChunk,
} from "@lumen/application";
import { validatorFor } from "@lumen/contracts";

/**
 * Reranker that asks a (small) LLM to score each candidate's relevance from 0 to 10.
 * A stand-in for a cross-encoder (ADR-0014); its value is measured with EV-01 (M-R04).
 */
export class LLMReranker implements Reranker {
  private readonly validator = validatorFor("rerank-result");

  constructor(
    private readonly deps: { llm: LLMProvider; prompts: PromptRegistry; promptRef: string },
  ) {}

  async rerank(query: string, candidates: readonly ScoredChunk[]): Promise<ScoredChunk[]> {
    if (candidates.length <= 1) return [...candidates];
    const template = await this.deps.prompts.get(this.deps.promptRef);
    const list = candidates
      .map((c, i) => `[${i}] Section ${c.chunk.sectionId}\n${c.chunk.content}`)
      .join("\n\n");

    const { value } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, { query, candidates: list }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: `${template.name}@${template.version}`,
      },
      this.validator,
    );

    const scores = new Map(value.scores.map((s) => [s.index, s.score]));
    return candidates
      .map((c, i) => ({ chunk: c.chunk, score: (scores.get(i) ?? 0) / 10 }))
      .sort((a, b) => b.score - a.score);
  }
}
