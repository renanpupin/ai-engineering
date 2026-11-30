// covers: FR-050, security-governance.md §4
import { describe, expect, it } from "vitest";
import { type EscalationContext, type EscalationPolicy, evaluateEscalation } from "../../src";
import { aRecommendation } from "../support/builders";

const policy: EscalationPolicy = { version: "1.0.0", minConfidence: 0.75, maxAutoAmount: 50_000 };

function aContext(overrides: Partial<EscalationContext> = {}): EscalationContext {
  return {
    recommendation: aRecommendation(),
    requestedAmount: 20_000,
    missingFields: [],
    reviewerAction: "accept",
    guardrailFlagged: false,
    budgetExceeded: false,
    ...overrides,
  };
}

describe("evaluateEscalation", () => {
  it("does not escalate a confident, complete, low-amount approval", () => {
    expect(evaluateEscalation(aContext(), policy)).toEqual([]);
  });

  it.each(["reject", "refer"] as const)("always escalates a %s outcome", (outcome) => {
    const context = aContext({ recommendation: aRecommendation({ outcome }) });

    expect(evaluateEscalation(context, policy)).toContain("outcome_requires_human");
  });

  it.each<[string, Partial<EscalationContext>, string]>([
    [
      "low confidence",
      { recommendation: aRecommendation({ confidence: 0.6 }) },
      "confidence_below_threshold",
    ],
    ["high amount", { requestedAmount: 75_000 }, "amount_above_threshold"],
    ["missing fields", { missingFields: ["ebitda"] }, "missing_required_fields"],
    ["reviewer escalation", { reviewerAction: "escalate" }, "reviewer_escalated"],
    ["failed revision", { reviewerAction: "revise" }, "reviewer_escalated"],
    ["guardrail flag", { guardrailFlagged: true }, "guardrail_flagged"],
    ["budget exceeded", { budgetExceeded: true }, "budget_exceeded"],
  ])("escalates on %s", (_, overrides, expected) => {
    expect(evaluateEscalation(aContext(overrides), policy)).toEqual([expected]);
  });

  it("reports every triggered rule", () => {
    const context = aContext({ requestedAmount: 75_000, guardrailFlagged: true });

    expect(evaluateEscalation(context, policy)).toEqual([
      "amount_above_threshold",
      "guardrail_flagged",
    ]);
  });
});
