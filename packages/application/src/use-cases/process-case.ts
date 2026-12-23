import { Case } from "@lumen/domain";
import type { Orchestrator } from "../agents/orchestrator";
import { ApplicationError } from "../errors";
import type { CaseRecord, CaseRepository } from "../ports/case-repository";

export class CaseNotFoundError extends ApplicationError {
  readonly code = "case_not_found";
}

/** Runs the agent workflow for a case and records the outcome (FR-032, FR-033). */
export class ProcessCase {
  constructor(
    private readonly deps: { repo: CaseRepository; orchestrator: Orchestrator; now?: () => Date },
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
    return updated;
  }

  private now(): string {
    return (this.deps.now?.() ?? new Date()).toISOString();
  }
}
