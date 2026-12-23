import { type Citation, validatorFor } from "@lumen/contracts";
import {
  createGuardrails,
  GuardrailBlockedError,
  type GuardrailEvent,
  type Guardrails,
} from "../guardrails/guardrail-chain";
import { completeStructured } from "../llm/complete-structured";
import type { AuditLog } from "../ports/audit-log";
import type { LLMProvider, TokenUsage } from "../ports/llm-provider";
import type { ScoredChunk } from "../ports/policy-index";
import type { PromptRegistry } from "../ports/prompt-registry";
import { promptRef, renderPrompt } from "../prompts/render-prompt";
import { withGroundingCheck } from "../retrieval/grounding";
import type { PolicyRetriever } from "../retrieval/policy-retriever";
import { sha256 } from "./submit-case";

export interface AnswerPolicyQuestionInput {
  readonly question: string;
  readonly policyVersion?: string;
  readonly requestId?: string;
  /** The authenticated user, for the audit trail. */
  readonly actor?: { readonly userId: string; readonly role: string };
}

export interface CallMetadata {
  readonly promptRef: string;
  readonly provider: string;
  readonly model: string;
  readonly usage: TokenUsage;
  readonly costUsd: number;
  readonly latencyMs: number;
  readonly attempts: number;
}

export interface Source {
  readonly sectionId: string;
  readonly sectionTitle: string;
  readonly score: number;
}

export interface AnswerPolicyQuestionOutput {
  readonly answer: string;
  readonly covered: boolean;
  readonly policyVersion: string;
  readonly citations: readonly Citation[];
  /** Sections placed in the context, best first. */
  readonly sources: readonly Source[];
  readonly meta: {
    readonly retrieval: { readonly bestSimilarity: number; readonly chunksUsed: number };
    /** null when the system abstained before calling a model. */
    readonly llm: CallMetadata | null;
    /** Guardrail checks that triggered on the question or the answer (FR-053). */
    readonly guardrails: readonly GuardrailEvent[];
  };
}

export const NOT_COVERED_ANSWER =
  "The credit policy does not cover this question. Please refer it to a credit reviewer.";

/**
 * Policy Q&A with RAG (FR-011, FR-012): retrieve → abstain or build context → generate with
 * citations → check grounding (with one repair) → return cited answer.
 */
export class AnswerPolicyQuestion {
  private readonly validator = validatorFor("policy-answer-draft");

  constructor(
    private readonly deps: {
      readonly llm: LLMProvider;
      readonly prompts: PromptRegistry;
      readonly promptRef: string;
      readonly retriever: PolicyRetriever;
      readonly guardrails?: Guardrails;
      readonly audit?: AuditLog;
    },
  ) {}

  /**
   * Guardrails around the RAG flow: the question is checked before retrieval or any model call
   * (injection blocks, PII is redacted), and the answer is checked before it is returned.
   */
  async execute(input: AnswerPolicyQuestionInput): Promise<AnswerPolicyQuestionOutput> {
    const guardrails = this.deps.guardrails ?? createGuardrails();
    const actor = input.actor
      ? { kind: "user" as const, id: input.actor.userId, role: input.actor.role }
      : { kind: "system" as const, id: "tooling" };
    const audit = {
      actor,
      traceId: input.requestId ?? null,
      inputSha256: await sha256(input.question),
    };

    const question = guardrails.question.run(input.question, { stage: "question" });
    if (question.verdict === "blocked") {
      await this.deps.audit?.append({
        ...audit,
        action: "guardrail.triggered",
        details: { events: question.events, blocked: true },
      });
      throw new GuardrailBlockedError(question.events);
    }

    const result = await this.answer({ ...input, question: question.text });
    const answer = guardrails.output.run(result.answer, { stage: "output", target: "answer" });
    const events = [...question.events, ...answer.events];
    await this.deps.audit?.append({
      ...audit,
      action: "policy.question_answered",
      outputRef: result.covered
        ? `answer:${result.citations.length}_citations`
        : "answer:abstained",
      versions: {
        policy: result.policyVersion,
        ...(result.meta.llm
          ? { prompt: result.meta.llm.promptRef, model: result.meta.llm.model }
          : {}),
      },
      details: { covered: result.covered, guardrails: events },
    });
    return { ...result, answer: answer.text, meta: { ...result.meta, guardrails: events } };
  }

  private async answer(input: AnswerPolicyQuestionInput): Promise<AnswerPolicyQuestionOutput> {
    const retrieval = await this.deps.retriever.retrieve(input.question, input.policyVersion);
    const sources = retrieval.chunks.map(toSource);
    const retrievalMeta = {
      bestSimilarity: retrieval.bestSimilarity,
      chunksUsed: retrieval.chunks.length,
    };

    if (!retrieval.covered) {
      return abstain(retrieval.policyVersion, {
        retrieval: retrievalMeta,
        llm: null,
        guardrails: [],
      });
    }

    const template = await this.deps.prompts.get(this.deps.promptRef);
    const ref = promptRef(template);
    const allowed = new Set(retrieval.chunks.map((c) => c.chunk.sectionId));

    const { value, response, attempts } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, {
          question: input.question,
          policy_version: retrieval.policyVersion,
          policy_context: formatContext(retrieval.chunks),
        }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: ref,
        ...(input.requestId ? { metadata: { requestId: input.requestId } } : {}),
      },
      withGroundingCheck(this.validator, allowed),
    );

    const llm: CallMetadata = {
      promptRef: ref,
      provider: response.provider,
      model: response.model,
      usage: response.usage,
      costUsd: response.costUsd ?? 0,
      latencyMs: response.latencyMs,
      attempts,
    };
    if (!value.covered) {
      return abstain(
        retrieval.policyVersion,
        { retrieval: retrievalMeta, llm, guardrails: [] },
        sources,
      );
    }

    const cited = [...new Set(value.cited_sections)];
    return {
      answer: value.answer,
      covered: true,
      policyVersion: retrieval.policyVersion,
      citations: cited.map((sectionId) => policyCitation(retrieval.policyVersion, sectionId)),
      sources,
      meta: { retrieval: retrievalMeta, llm, guardrails: [] },
    };
  }
}

/** Sections as plain text blocks; the prompt wraps the whole block as untrusted data. */
export function formatContext(chunks: readonly ScoredChunk[]): string {
  return chunks
    .map(({ chunk }) => `[Section ${chunk.sectionId}]\n${chunk.content}`)
    .join("\n\n---\n\n");
}

function abstain(
  policyVersion: string,
  meta: AnswerPolicyQuestionOutput["meta"],
  sources: readonly Source[] = [],
): AnswerPolicyQuestionOutput {
  return {
    answer: NOT_COVERED_ANSWER,
    covered: false,
    policyVersion,
    citations: [],
    sources,
    meta,
  };
}

function policyCitation(policyVersion: string, sectionId: string): Citation {
  return {
    type: "policy",
    policy_version: policyVersion,
    section_id: sectionId,
    document_id: null,
    page: null,
  };
}

function toSource({ chunk, score }: ScoredChunk): Source {
  return { sectionId: chunk.sectionId, sectionTitle: chunk.sectionTitle, score };
}
