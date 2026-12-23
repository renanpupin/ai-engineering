import {
  type PolicyFindings,
  type RecommendationDraft,
  type RiskAssessment,
  type Validator,
  validatorFor,
} from "@lumen/contracts";
import { completeStructured } from "../llm/complete-structured";
import type { LLMMessage, LLMProvider } from "../ports/llm-provider";
import type { PromptRegistry } from "../ports/prompt-registry";
import { promptRef, renderPrompt } from "../prompts/render-prompt";

export type Draft = RecommendationDraft;

export interface SynthesisInput {
  readonly applicationSummary: string;
  readonly extractionSummary: string;
  readonly risk: RiskAssessment;
  readonly findings: PolicyFindings;
  readonly policyVersion: string;
  /** Reviewer issues from a previous attempt; the draft is revised once (FR-040). */
  readonly reviewIssues?: readonly string[];
}

/** AG-01 synthesis: proposes an outcome with Chain-of-Thought instructions and grounded citations. */
export class DecisionSynthesizer {
  constructor(
    private readonly deps: { llm: LLMProvider; prompts: PromptRegistry; promptRef: string },
  ) {}

  async run(input: SynthesisInput): Promise<Draft> {
    const template = await this.deps.prompts.get(this.deps.promptRef);
    const allowed = findingSections(input.findings);
    const messages: LLMMessage[] = renderPrompt(template, {
      application_summary: input.applicationSummary,
      extraction_summary: input.extractionSummary,
      risk_summary: riskSummary(input.risk),
      policy_version: input.policyVersion,
      policy_findings: findingsSummary(input.findings),
    });
    if (input.reviewIssues?.length) {
      messages.push({
        role: "user",
        content: `A reviewer found these issues in your previous draft. Fix them:\n- ${input.reviewIssues.join("\n- ")}`,
      });
    }
    const { value } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages,
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: promptRef(template),
      },
      citingFindings(validatorFor("recommendation-draft"), allowed),
    );
    return value;
  }
}

export function findingSections(findings: PolicyFindings): Set<string> {
  return new Set(
    findings.findings.flatMap((f) => f.citations.map((c) => c.section_id ?? "")).filter(Boolean),
  );
}

export function riskSummary(risk: RiskAssessment): string {
  const factors = risk.top_factors.map(
    (f) => `${f.feature} (${f.contribution >= 0 ? "+" : ""}${f.contribution.toFixed(3)})`,
  );
  return [
    `Probability of default: ${(risk.probability_of_default * 100).toFixed(1)} %`,
    `Risk band: ${risk.risk_band} (model ${risk.model_version})`,
    `Main factors (contribution to probability of default): ${factors.join(", ")}`,
  ].join("\n");
}

export function findingsSummary(findings: PolicyFindings): string {
  return findings.findings
    .map((f) => {
      const sections = f.citations.map((c) => c.section_id).join(", ");
      const state =
        f.satisfied === null
          ? "cannot be checked (missing data)"
          : f.satisfied
            ? "satisfied"
            : "NOT satisfied";
      return `- [${sections}] ${f.rule_summary} — applies: ${f.applies}, ${state}`;
    })
    .join("\n");
}

function citingFindings(
  validator: Validator<Draft>,
  allowed: ReadonlySet<string>,
): Validator<Draft> {
  return {
    ...validator,
    validate(input) {
      const result = validator.validate(input);
      if (!result.ok) return result;
      const unknown = result.value.cited_sections.filter((s) => !allowed.has(s));
      return unknown.length > 0
        ? {
            ok: false,
            errors: [
              `cited_sections: ${unknown.join(", ")} not among the policy findings (${[...allowed].join(", ")})`,
            ],
          }
        : result;
    },
  };
}
