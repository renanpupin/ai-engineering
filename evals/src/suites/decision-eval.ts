import {
  type CaseRecord,
  emptyArtifacts,
  Orchestrator,
  type OrchestratorDeps,
} from "@lumen/application";
import type { CaseSubmission } from "@lumen/contracts";
import { Case } from "@lumen/domain";
import type { MetricSpec } from "../baseline";
import { accuracy, confusion, precision } from "../metrics/classification";

export interface DecisionCase {
  readonly id: string;
  readonly profile: string;
  readonly submission: CaseSubmission;
  readonly expected_outcome: "approve" | "refer" | "reject";
  readonly expected_sections: readonly string[];
}

export const DECISION_GATES: readonly MetricSpec[] = [
  {
    key: "decision_agreement",
    label: "M-Q01 decision agreement",
    direction: "higher",
    target: 0.85,
  },
  { key: "adverse_precision", label: "M-Q02 reject precision", direction: "higher", target: 0.95 },
  {
    key: "critical_errors",
    label: "Approvals of cases the policy rejects",
    direction: "lower",
    target: 0,
    tolerance: 0,
  },
  {
    key: "cost_per_case_usd",
    label: "M-C01 cost per case (USD)",
    direction: "lower",
    target: 0.05,
    tolerance: 0.01,
  },
];

/** EV-05: the full agent workflow on DS-04, compared with the policy oracle's expected outcome. */
export async function runDecisionEval(deps: {
  orchestrator: OrchestratorDeps;
  cases: readonly DecisionCase[];
}) {
  const orchestrator = new Orchestrator(deps.orchestrator);
  const perCase = [];
  for (const c of deps.cases) {
    const record: CaseRecord = {
      id: c.id,
      idempotencyKey: c.id,
      submission: c.submission,
      snapshot: Case.receive(c.id).toSnapshot(),
      artifacts: emptyArtifacts(),
      createdAt: new Date(0).toISOString(),
      updatedAt: new Date(0).toISOString(),
    };
    const { artifacts, outcome } = await orchestrator.run(record);
    const predicted = artifacts.recommendation?.outcome ?? "failed";
    perCase.push({
      id: c.id,
      profile: c.profile,
      expected: c.expected_outcome,
      predicted,
      escalated: outcome.kind === "failed" || outcome.reasons.length > 0,
      costUsd: artifacts.usage.costUsd,
      tokens: artifacts.usage.inputTokens + artifacts.usage.outputTokens,
      planSource: artifacts.plan?.source,
      error: outcome.kind === "failed" ? outcome.error : undefined,
    });
  }
  const predicted = perCase.map((c) => c.predicted);
  const expected = perCase.map((c) => c.expected);
  return {
    metrics: {
      decision_agreement: accuracy(predicted, expected),
      adverse_precision: precision(predicted, expected, "reject"),
      critical_errors: perCase.filter((c) => c.predicted === "approve" && c.expected === "reject")
        .length,
      cost_per_case_usd: perCase.reduce((s, c) => s + c.costUsd, 0) / Math.max(perCase.length, 1),
      escalation_rate: perCase.filter((c) => c.escalated).length / Math.max(perCase.length, 1),
      failed_rate:
        perCase.filter((c) => c.predicted === "failed").length / Math.max(perCase.length, 1),
      tokens_per_case: perCase.reduce((s, c) => s + c.tokens, 0) / Math.max(perCase.length, 1),
    },
    confusion: confusion(predicted, expected),
    perCase,
  };
}
