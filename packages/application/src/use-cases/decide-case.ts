import { type Actor, Case, can, type HumanRole, type Outcome } from "@lumen/domain";
import { ApplicationError } from "../errors";
import type { AuditLog } from "../ports/audit-log";
import type { CaseRecord, CaseRepository } from "../ports/case-repository";
import { CaseNotFoundError } from "./process-case";

export class NotAuthorizedError extends ApplicationError {
  readonly code = "forbidden";
}

/** The four-eyes rule: whoever submitted a case may not decide it. */
export class SegregationOfDutiesError extends ApplicationError {
  readonly code = "segregation_of_duties";
}

export interface DecideCaseInput {
  readonly caseId: string;
  readonly outcome: Outcome;
  readonly reason?: string;
  readonly actor: { readonly userId: string; readonly role: HumanRole };
  readonly traceId?: string;
}

/**
 * FR-050: a reviewer approves, rejects or refers a case. The domain enforces the lifecycle and
 * that overrides carry a reason; this use case adds RBAC, segregation of duties and the audit event.
 */
export class DecideCase {
  constructor(private readonly deps: { repo: CaseRepository; audit: AuditLog; now?: () => Date }) {}

  async execute(input: DecideCaseInput): Promise<CaseRecord> {
    if (!can(input.actor.role, "case:decide")) {
      throw new NotAuthorizedError(`Role "${input.actor.role}" may not decide cases.`);
    }
    const record = await this.deps.repo.get(input.caseId);
    if (!record) throw new CaseNotFoundError(`Case ${input.caseId} not found.`);
    if (record.submittedBy && record.submittedBy === input.actor.userId) {
      throw new SegregationOfDutiesError("A reviewer may not decide a case they submitted.");
    }

    const kase = Case.rehydrate(record.snapshot);
    const actor: Actor = { kind: "human", userId: input.actor.userId, role: input.actor.role };
    kase.decide({
      outcome: input.outcome,
      actor,
      ...(input.reason ? { reason: input.reason } : {}),
    });

    const updated: CaseRecord = {
      ...record,
      snapshot: kase.toSnapshot(),
      updatedAt: (this.deps.now?.() ?? new Date()).toISOString(),
    };
    await this.deps.repo.save(updated);
    const decision = kase.decision;
    await this.deps.audit.append({
      actor: { kind: "user", id: input.actor.userId, role: input.actor.role },
      action: "case.decided",
      caseId: record.id,
      traceId: input.traceId ?? null,
      outputRef: `decision:${input.outcome}`,
      versions: record.artifacts.versions,
      details: {
        recommended: record.artifacts.recommendation?.outcome ?? null,
        overrides_recommendation: decision?.overridesRecommendation ?? false,
        // Reasons are free text: stored on the case, referenced here by presence only (GOV-05).
        reason_given: decision?.reason !== null,
        escalation_reasons: record.snapshot.escalationReasons,
      },
    });
    return updated;
  }
}
