import type { FastifyInstance } from "fastify";
import { authorize, principalOf } from "../auth";
import type { Services } from "../container";

const body = {
  type: "object",
  required: ["question"],
  additionalProperties: false,
  properties: {
    question: { type: "string", minLength: 1, maxLength: 2000 },
    policy_version: { type: "string", minLength: 1, maxLength: 50 },
  },
} as const;

/** POST /v1/policy/questions — policy Q&A grounded in the credit policy (FR-011, FR-012). */
export function registerPolicyRoutes(app: FastifyInstance, services: Services): void {
  app.post<{ Body: { question: string; policy_version?: string } }>(
    "/v1/policy/questions",
    { preHandler: authorize(services, "policy:ask"), schema: { body } },
    async (request) => {
      const result = await services.answerPolicyQuestion.execute({
        question: request.body.question,
        requestId: request.id,
        actor: principalOf(request),
        ...(request.body.policy_version ? { policyVersion: request.body.policy_version } : {}),
      });
      const { llm, retrieval, guardrails } = result.meta;
      return {
        answer: result.answer,
        covered: result.covered,
        policy_version: result.policyVersion,
        citations: result.citations,
        sources: result.sources.map((s) => ({
          section_id: s.sectionId,
          section_title: s.sectionTitle,
          score: Number(s.score.toFixed(4)),
        })),
        meta: {
          guardrails,
          retrieval: {
            best_similarity: Number(retrieval.bestSimilarity.toFixed(4)),
            chunks_used: retrieval.chunksUsed,
          },
          llm: llm && {
            prompt: llm.promptRef,
            provider: llm.provider,
            model: llm.model,
            input_tokens: llm.usage.inputTokens,
            output_tokens: llm.usage.outputTokens,
            cost_usd: llm.costUsd,
            latency_ms: llm.latencyMs,
            attempts: llm.attempts,
          },
        },
      };
    },
  );
}
