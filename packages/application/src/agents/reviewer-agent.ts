import {
  type ReviewResult,
  type RiskAssessment,
  type Validator,
  validatorFor,
} from "@lumen/contracts";
import { completeStructured } from "../llm/complete-structured";
import type { LLMProvider } from "../ports/llm-provider";
import type { PromptRegistry } from "../ports/prompt-registry";
import { promptRef, renderPrompt } from "../prompts/render-prompt";
import type { Draft } from "./decision-synthesizer";

const CRITERIA = [
  "groundedness",
  "citation_validity",
  "policy_compliance",
  "completeness",
  "risk_consistency",
] as const;

export interface ReviewInput {
  readonly draft: Draft;
  readonly risk: RiskAssessment;
  readonly allowedSections: ReadonlySet<string>;
  readonly evidence: string;
}

/**
 * AG-05: LLM-as-a-judge with a rubric, after deterministic checks (docs/concepts/05-quality/
 * llm-as-a-judge.md). Deterministic failures never reach the model: they escalate directly.
 */
export class ReviewerAgent {
  constructor(
    private readonly deps: { llm: LLMProvider; prompts: PromptRegistry; promptRef: string },
  ) {}

  async run(input: ReviewInput): Promise<ReviewResult> {
    const issues = deterministicIssues(input);
    if (issues.length > 0) {
      return {
        passed: false,
        action: "escalate",
        scores: CRITERIA.map((criterion) => {
          const own = issues.filter((i) => i.criterion === criterion).map((i) => i.issue);
          return { criterion, score: own.length > 0 ? 0 : 1, issues: own };
        }),
      };
    }

    const template = await this.deps.prompts.get(this.deps.promptRef);
    const { value } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, {
          recommendation: JSON.stringify(input.draft, null, 2),
          evidence: input.evidence,
        }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: promptRef(template),
      },
      everyCriterionOnce(validatorFor("review-result")),
    );
    // The action is derived from the scores in code, so it cannot contradict them.
    const passed = value.scores.every((s) => s.score >= 0.7);
    return {
      ...value,
      passed,
      action: passed ? "accept" : value.action === "accept" ? "revise" : value.action,
    };
  }
}

function deterministicIssues({ draft, risk, allowedSections }: ReviewInput) {
  const issues: { criterion: (typeof CRITERIA)[number]; issue: string }[] = [];
  const unknown = draft.cited_sections.filter((s) => !allowedSections.has(s));
  if (unknown.length > 0) {
    issues.push({
      criterion: "citation_validity",
      issue: `cites sections not in the findings: ${unknown.join(", ")}`,
    });
  }
  // Policy 5.2: band E must be rejected, band D must be referred.
  if (risk.risk_band === "E" && draft.outcome !== "reject") {
    issues.push({ criterion: "risk_consistency", issue: "band E must be rejected (policy 5.2)" });
  }
  if (risk.risk_band === "D" && draft.outcome === "approve") {
    issues.push({ criterion: "risk_consistency", issue: "band D must be referred (policy 5.2)" });
  }
  return issues;
}

function everyCriterionOnce(validator: Validator<ReviewResult>): Validator<ReviewResult> {
  return {
    ...validator,
    validate(input) {
      const result = validator.validate(input);
      if (!result.ok) return result;
      const missing = CRITERIA.filter(
        (c) => result.value.scores.filter((s) => s.criterion === c).length !== 1,
      );
      return missing.length > 0
        ? { ok: false, errors: missing.map((c) => `scores: need exactly one "${c}"`) }
        : result;
    },
  };
}
