import { Case } from "@lumen/domain";
import type { Orchestrator } from "../agents/orchestrator";
import { ApplicationError } from "../errors";
import type { AuditLog } from "../ports/audit-log";
import type { CaseRecord, CaseRepository } from "../ports/case-repository";
import { sha256, stableStringify } from "./submit-case";

export class CaseNotFoundError extends ApplicationError {
  readonly code = "case_not_found";
}

/** Runs the agent workflow for a case and records the outcome (FR-032, FR-033). */
export class ProcessCase {
  constructor(
    private readonly deps: {
      repo: CaseRepository;
      orchestrator: Orchestrator;
      audit?: AuditLog;
      now?: () => Date;
    },
  ) {}

  /** Worker entry point: processes the oldest received case, if any. */
  async processNext(): Promise<CaseRecord | null> {
    const record = await this.deps.repo.claimNext();
    return record ? this.process(record) : null;
  }

  async processById(id: string): Promise<CaseRecord> {
    const record = await this.deps.repo.get(id);
    if (!record) throw new CaseNotFoundError(`Case ${id} not found.`);
    return this.process(record);
  }

  private async process(record: CaseRecord): Promise<CaseRecord> {
    const kase = Case.rehydrate(record.snapshot);
    kase.startProcessing(); // enforces received → processing
    await this.deps.repo.save({ ...record, snapshot: kase.toSnapshot(), updatedAt: this.now() });

    const { artifacts, outcome } = await this.deps.orchestrator.run(record);
    if (outcome.kind === "completed") kase.complete(outcome.recommendation, outcome.reasons);
    else kase.fail();

    const updated: CaseRecord = {
      ...record,
      snapshot: kase.toSnapshot(),
      artifacts,
      updatedAt: this.now(),
    };
    await this.deps.repo.save(updated);
    await this.record(updated, outcome.kind === "failed" ? outcome.error : undefined);
    return updated;
  }

  /** Audit: what the agents produced, with every version that produced it (GOV-03, GOV-04). */
  private async record(record: CaseRecord, error?: string): Promise<void> {
    const audit = this.deps.audit;
    if (!audit) return;
    const { artifacts, snapshot } = record;
    const actor = {
      kind: "agent" as const,
      id: "orchestrator",
      version: artifacts.versions.prompts,
    };
    if (artifacts.guardrails?.length) {
      await audit.append({
        actor,
        action: "guardrail.triggered",
        caseId: record.id,
        details: { events: artifacts.guardrails },
      });
    }
    await audit.append({
      actor,
      action: "case.processed",
      caseId: record.id,
      inputSha256: await sha256(stableStringify(record.submission)),
      outputRef: artifacts.recommendation
        ? `recommendation:${artifacts.recommendation.outcome}`
        : null,
      versions: artifacts.versions,
      details: {
        status: snapshot.status,
        escalation_reasons: snapshot.escalationReasons,
        confidence: artifacts.recommendation?.confidence ?? null,
        plan_source: artifacts.plan?.source ?? null,
        usage: artifacts.usage,
        ...(error ? { error } : {}),
      },
    });
  }

  private now(): string {
    return (this.deps.now?.() ?? new Date()).toISOString();
  }
}
