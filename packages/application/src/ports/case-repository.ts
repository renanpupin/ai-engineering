import type {
  CaseSubmission,
  ExtractionResult,
  PlanDraft,
  PolicyFindings,
  Recommendation,
  ReviewResult,
  RiskAssessment,
} from "@lumen/contracts";
import type { CaseSnapshot } from "@lumen/domain";
import type { GuardrailEvent } from "../guardrails/guardrail-chain";

/** One executed step of the workflow: the case's short-term memory and audit of the run. */
export interface StepRecord {
  readonly id: string;
  readonly agent: string;
  readonly status: "succeeded" | "failed";
  readonly startedAt: string;
  readonly durationMs: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
  readonly error?: string;
}

/** Everything the agents produced for a case, with the versions that produced it (GOV-04). */
export interface CaseArtifacts {
  readonly plan?: PlanDraft & { readonly source: "model" | "fallback" };
  readonly extraction?: ExtractionResult;
  readonly findings?: PolicyFindings;
  readonly risk?: RiskAssessment;
  readonly recommendation?: Recommendation;
  readonly review?: ReviewResult;
  /** Guardrail checks that triggered on the documents and on the model output (FR-053). */
  readonly guardrails?: readonly GuardrailEvent[];
  readonly steps: readonly StepRecord[];
  readonly versions: Readonly<Record<string, string>>;
  readonly usage: {
    readonly inputTokens: number;
    readonly outputTokens: number;
    readonly costUsd: number;
  };
}

export interface CaseRecord {
  readonly id: string;
  readonly idempotencyKey: string;
  /** User who submitted the case (null for cases created before Phase 6 or by tooling). */
  readonly submittedBy?: string | null;
  readonly submission: CaseSubmission;
  readonly snapshot: CaseSnapshot;
  readonly artifacts: CaseArtifacts;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export const emptyArtifacts = (): CaseArtifacts => ({
  steps: [],
  versions: {},
  usage: { inputTokens: 0, outputTokens: 0, costUsd: 0 },
});

/** Port to case persistence (PostgreSQL in production). */
export interface CaseRepository {
  /** Inserts unless the idempotency key exists; then returns the existing record. */
  create(record: CaseRecord): Promise<{ record: CaseRecord; created: boolean }>;
  get(id: string): Promise<CaseRecord | null>;
  save(record: CaseRecord): Promise<void>;
  /** Leases the oldest received case to one worker (no two workers get the same case). */
  claimNext(): Promise<CaseRecord | null>;
}
