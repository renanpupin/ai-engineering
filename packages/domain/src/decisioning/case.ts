import { DomainError } from "../shared/domain-error";
import type { Actor } from "./actor";
import type { EscalationReason } from "./escalation-rules";
import { isAdverse, type Outcome } from "./outcome";
import type { Recommendation } from "./recommendation";

export type CaseStatus =
  | "received"
  | "processing"
  | "rejected_input"
  | "recommended"
  | "awaiting_review"
  | "decided";

export interface Decision {
  readonly outcome: Outcome;
  readonly actor: Actor;
  readonly reason: string | null;
  readonly overridesRecommendation: boolean;
}

/** Plain data form of a case, for persistence. Rehydration restores the same invariants. */
export interface CaseSnapshot {
  readonly id: string;
  readonly status: CaseStatus;
  readonly recommendation: Recommendation | null;
  readonly escalationReasons: readonly string[];
  readonly decision: Decision | null;
}

export class InvalidTransition extends DomainError {
  readonly code = "invalid_transition";
}

export class HumanApprovalRequired extends DomainError {
  readonly code = "human_approval_required";
}

export class OverrideReasonRequired extends DomainError {
  readonly code = "override_reason_required";
}

const TRANSITIONS: Readonly<Record<CaseStatus, readonly CaseStatus[]>> = {
  received: ["processing", "rejected_input"],
  processing: ["recommended", "awaiting_review"],
  rejected_input: [],
  recommended: ["decided"],
  awaiting_review: ["decided"],
  decided: [],
};

/**
 * Aggregate root of the Decisioning context. Enforces the case lifecycle
 * (domain-model.md) and the decision invariants 1 and 2.
 */
export class Case {
  private _status: CaseStatus = "received";
  private _recommendation: Recommendation | null = null;
  private _escalationReasons: readonly string[] = [];
  private _decision: Decision | null = null;

  private constructor(readonly id: string) {}

  static receive(id: string): Case {
    return new Case(id);
  }

  static rehydrate(snapshot: CaseSnapshot): Case {
    const kase = new Case(snapshot.id);
    kase._status = snapshot.status;
    kase._recommendation = snapshot.recommendation;
    kase._escalationReasons = [...snapshot.escalationReasons];
    kase._decision = snapshot.decision;
    return kase;
  }

  toSnapshot(): CaseSnapshot {
    return {
      id: this.id,
      status: this._status,
      recommendation: this._recommendation,
      escalationReasons: [...this._escalationReasons],
      decision: this._decision,
    };
  }

  get status(): CaseStatus {
    return this._status;
  }

  get recommendation(): Recommendation | null {
    return this._recommendation;
  }

  get escalationReasons(): readonly string[] {
    return this._escalationReasons;
  }

  get decision(): Decision | null {
    return this._decision;
  }

  startProcessing(): void {
    this.transitionTo("processing");
  }

  rejectInput(): void {
    this.transitionTo("rejected_input");
  }

  /** Completes processing. Any escalation reason sends the case to human review. */
  complete(recommendation: Recommendation, escalationReasons: readonly EscalationReason[]): void {
    this.transitionTo(escalationReasons.length > 0 ? "awaiting_review" : "recommended");
    this._recommendation = recommendation;
    this._escalationReasons = [...escalationReasons];
  }

  /** Processing failed: the case is escalated, never silently dropped (NFR-R05). */
  fail(): void {
    this.transitionTo("awaiting_review");
    this._escalationReasons = ["processing_failed"];
  }

  decide(input: { outcome: Outcome; actor: Actor; reason?: string }): void {
    const { outcome, actor } = input;
    const reason = input.reason?.trim() || null;
    const overrides = this._recommendation !== null && this._recommendation.outcome !== outcome;

    if (actor.kind === "autonomy_rule") {
      this.assertAutonomyMayDecide(actor, outcome);
    }
    if (this._status === "awaiting_review" && actor.kind !== "human") {
      throw new HumanApprovalRequired("Escalated cases can only be decided by a human.");
    }
    if (this._status === "awaiting_review" && actor.kind === "human" && actor.role !== "reviewer") {
      throw new HumanApprovalRequired("Escalated cases must be decided by a reviewer.");
    }
    if (overrides && reason === null) {
      throw new OverrideReasonRequired("Overriding a recommendation requires a reason.");
    }

    this.transitionTo("decided");
    this._decision = Object.freeze({ outcome, actor, reason, overridesRecommendation: overrides });
  }

  private assertAutonomyMayDecide(
    actor: Extract<Actor, { kind: "autonomy_rule" }>,
    outcome: Outcome,
  ) {
    if (isAdverse(outcome)) {
      throw new HumanApprovalRequired(`An adverse outcome ("${outcome}") requires a human.`);
    }
    if (actor.level !== "L3") {
      throw new HumanApprovalRequired(`Autonomy level ${actor.level} cannot issue decisions.`);
    }
  }

  private transitionTo(next: CaseStatus): void {
    if (!TRANSITIONS[this._status].includes(next)) {
      throw new InvalidTransition(`Cannot move a case from "${this._status}" to "${next}".`);
    }
    this._status = next;
  }
}
