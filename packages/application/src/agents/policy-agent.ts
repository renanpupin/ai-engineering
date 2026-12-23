import {
  type Citation,
  type PolicyFindings,
  type PolicyFindingsDraft,
  type Validator,
  validatorFor,
} from "@lumen/contracts";
import { completeStructured } from "../llm/complete-structured";
import type { LLMProvider } from "../ports/llm-provider";
import type { ScoredChunk } from "../ports/policy-index";
import type { PromptRegistry } from "../ports/prompt-registry";
import { promptRef, renderPrompt } from "../prompts/render-prompt";
import type { PolicyRetriever } from "../retrieval/policy-retriever";
import { formatContext } from "../use-cases/answer-policy-question";

/**
 * Retrieval queries that cover the policy areas every application touches. Several focused
 * queries retrieve better than one long one (context engineering).
 */
export const POLICY_QUERIES = [
  "business eligibility years in business excluded sectors jurisdiction",
  "debt service coverage ratio DSCR minimum referral rejection",
  "leverage total debt EBITDA liquidity cash revenue concentration customer",
  "risk band probability of default approve refer reject",
  "maximum loan amount revenue tenor collateral",
  "credit reviewer approval adverse decision automated tools",
] as const;

export interface PolicyAgentResult {
  readonly findings: PolicyFindings;
  readonly policyVersion: string;
}

/** AG-03: retrieves the applicable policy sections and checks the application against them. */
export class PolicyAgent {
  constructor(
    private readonly deps: {
      llm: LLMProvider;
      prompts: PromptRegistry;
      promptRef: string;
      retriever: PolicyRetriever;
    },
  ) {}

  async run(profile: string): Promise<PolicyAgentResult> {
    const results = await Promise.all(POLICY_QUERIES.map((q) => this.deps.retriever.retrieve(q)));
    const policyVersion = results[0]?.policyVersion ?? "unknown";
    const chunks = dedupe(results.flatMap((r) => r.chunks));
    const allowed = new Set(chunks.map((c) => c.chunk.sectionId));

    const template = await this.deps.prompts.get(this.deps.promptRef);
    const { value } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, {
          application_profile: profile,
          policy_version: policyVersion,
          policy_context: formatContext(chunks),
        }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: promptRef(template),
      },
      citingOnly(validatorFor("policy-findings-draft"), allowed),
    );

    const cite = (sectionId: string): Citation => ({
      type: "policy",
      policy_version: policyVersion,
      section_id: sectionId,
      document_id: null,
      page: null,
    });
    return {
      policyVersion,
      findings: {
        covered: value.covered,
        findings: value.findings.map((f) => ({
          rule_summary: f.rule_summary,
          applies: f.applies,
          satisfied: f.satisfied,
          citations: f.cited_sections.map(cite),
        })),
      },
    };
  }
}

function dedupe(chunks: readonly ScoredChunk[]): ScoredChunk[] {
  const seen = new Map<string, ScoredChunk>();
  for (const c of chunks) if (!seen.has(c.chunk.chunkId)) seen.set(c.chunk.chunkId, c);
  return [...seen.values()].sort((a, b) =>
    a.chunk.sectionId.localeCompare(b.chunk.sectionId, "en", { numeric: true }),
  );
}

function citingOnly(
  validator: Validator<PolicyFindingsDraft>,
  allowed: ReadonlySet<string>,
): Validator<PolicyFindingsDraft> {
  return {
    ...validator,
    validate(input) {
      const result = validator.validate(input);
      if (!result.ok) return result;
      const unknown = [...new Set(result.value.findings.flatMap((f) => f.cited_sections))].filter(
        (s) => !allowed.has(s),
      );
      return unknown.length > 0
        ? {
            ok: false,
            errors: [`cited_sections: ${unknown.join(", ")} not in the provided sections`],
          }
        : result;
    },
  };
}
