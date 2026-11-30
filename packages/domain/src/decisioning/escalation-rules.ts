import { isAdverse } from "./outcome";
import type { Recommendation } from "./recommendation";

/** Reasons a case is sent to human review (security-governance.md §4, FR-050). */
export type EscalationReason =
  | "outcome_requires_human"
  | "confidence_below_threshold"
  | "amount_above_threshold"
  | "missing_required_fields"
  | "reviewer_escalated"
  | "guardrail_flagged"
  | "budget_exceeded";

/** Versioned configuration of the escalation rules. */
export interface EscalationPolicy {
  readonly version: string;
  readonly minConfidence: number;
  readonly maxAutoAmount: number;
}

export interface EscalationContext {
  readonly recommendation: Recommendation;
  readonly requestedAmount: number;
  readonly missingFields: readonly string[];
  readonly reviewerAction: "accept" | "revise" | "escalate";
  readonly guardrailFlagged: boolean;
  readonly budgetExceeded: boolean;
}

/** Returns every rule that requires human review. An empty list means the case may be recommended. */
export function evaluateEscalation(
  context: EscalationContext,
  policy: EscalationPolicy,
): EscalationReason[] {
  const checks: ReadonlyArray<[boolean, EscalationReason]> = [
    [isAdverse(context.recommendation.outcome), "outcome_requires_human"],
    [context.recommendation.confidence < policy.minConfidence, "confidence_below_threshold"],
    [context.requestedAmount > policy.maxAutoAmount, "amount_above_threshold"],
    [context.missingFields.length > 0, "missing_required_fields"],
    [context.reviewerAction !== "accept", "reviewer_escalated"],
    [context.guardrailFlagged, "guardrail_flagged"],
    [context.budgetExceeded, "budget_exceeded"],
  ];
  return checks.filter(([triggered]) => triggered).map(([, reason]) => reason);
}
