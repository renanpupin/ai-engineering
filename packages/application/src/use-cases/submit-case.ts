import { type CaseSubmission, validatorFor } from "@lumen/contracts";
import { Case } from "@lumen/domain";
import { ApplicationError } from "../errors";
import { type CaseRecord, type CaseRepository, emptyArtifacts } from "../ports/case-repository";

export class InvalidSubmissionError extends ApplicationError {
  readonly code = "invalid_submission";
}

export class IdempotencyConflictError extends ApplicationError {
  readonly code = "idempotency_conflict";
}

/** FR-030: validates and stores an application as a `received` case. Idempotent (NFR-R04). */
export class SubmitCase {
  private readonly validator = validatorFor("case-submission");

  constructor(
    private readonly deps: { repo: CaseRepository; newId: () => string; now?: () => Date },
  ) {}

  async execute(input: {
    submission: unknown;
    idempotencyKey: string;
  }): Promise<{ record: CaseRecord; created: boolean }> {
    const result = this.validator.validate(input.submission);
    if (!result.ok) throw new InvalidSubmissionError(result.errors.join("; "));
    const now = (this.deps.now?.() ?? new Date()).toISOString();
    const kase = Case.receive(this.deps.newId());
    const outcome = await this.deps.repo.create({
      id: kase.id,
      idempotencyKey: input.idempotencyKey,
      submission: result.value,
      snapshot: kase.toSnapshot(),
      artifacts: emptyArtifacts(),
      createdAt: now,
      updatedAt: now,
    });
    if (
      !outcome.created &&
      stableStringify(outcome.record.submission) !== stableStringify(result.value)
    ) {
      throw new IdempotencyConflictError(
        "Idempotency key was already used with a different application.",
      );
    }
    return outcome;
  }
}

export function stableStringify(value: CaseSubmission | unknown): string {
  return JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
}
