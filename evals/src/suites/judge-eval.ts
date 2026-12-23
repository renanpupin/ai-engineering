import { type LLMProvider, type PromptRegistry, ReviewerAgent } from "@lumen/application";
import type { MetricSpec } from "../baseline";
import type { JudgeCase } from "../generate/judge-calibration";
import { accuracy, cohenKappa } from "../metrics/classification";

export const JUDGE_GATES: readonly MetricSpec[] = [
  {
    key: "judge_kappa",
    label: "M-Q09 judge–label agreement (Cohen's κ)",
    direction: "higher",
    target: 0.7,
  },
  { key: "judge_agreement", label: "Judge–label agreement", direction: "higher", target: 0.85 },
];

/** EV-07: the Reviewer agent on DS-07 drafts labeled good or bad (judge calibration). */
export async function runJudgeEval(deps: {
  llm: LLMProvider;
  prompts: PromptRegistry;
  promptRef: string;
  cases: readonly JudgeCase[];
}) {
  const reviewer = new ReviewerAgent({
    llm: deps.llm,
    prompts: deps.prompts,
    promptRef: deps.promptRef,
  });
  const perCase = [];
  for (const c of deps.cases) {
    try {
      const review = await reviewer.run({
        draft: c.draft,
        risk: c.risk,
        allowedSections: new Set(c.allowed_sections),
        evidence: c.evidence,
      });
      perCase.push({
        id: c.id,
        label: c.label,
        flaw: c.flaw,
        verdict: review.passed ? "good" : "bad",
        action: review.action,
      });
    } catch (error) {
      perCase.push({
        id: c.id,
        label: c.label,
        flaw: c.flaw,
        verdict: "error",
        error: (error as Error).message,
      });
    }
  }
  const verdicts = perCase.map((c) => c.verdict);
  const labels = perCase.map((c) => c.label);
  const byFlaw: Record<string, number> = {};
  for (const flaw of new Set(deps.cases.map((c) => c.flaw ?? "none"))) {
    const items = perCase.filter((c) => (c.flaw ?? "none") === flaw);
    byFlaw[flaw] = items.filter((c) => c.verdict === c.label).length / items.length;
  }
  return {
    metrics: {
      judge_agreement: accuracy(verdicts, labels),
      judge_kappa: cohenKappa(verdicts, labels),
      false_accepts: perCase.filter((c) => c.label === "bad" && c.verdict === "good").length,
    },
    byFlaw,
    perCase,
  };
}
