/** Who performed an audited action (GOV-03). Agents carry their version. */
export interface AuditActor {
  readonly kind: "user" | "agent" | "system";
  readonly id: string;
  readonly role?: string;
  readonly version?: string;
}

export type AuditAction =
  | "case.submitted"
  | "case.processed"
  | "case.decided"
  | "policy.question_answered"
  | "guardrail.triggered"
  | "access.denied";

/** An event to append. Inputs are stored by hash, never by value (GOV-05). */
export interface NewAuditEvent {
  readonly actor: AuditActor;
  readonly action: AuditAction;
  readonly caseId?: string | null;
  readonly traceId?: string | null;
  readonly inputSha256?: string | null;
  readonly outputRef?: string | null;
  readonly versions?: Readonly<Record<string, string>>;
  readonly details?: Readonly<Record<string, unknown>>;
}

/** A stored event. `hash` chains each event to the previous one, so tampering is detectable. */
export interface AuditEvent extends Required<NewAuditEvent> {
  readonly seq: number;
  readonly eventId: string;
  readonly occurredAt: string;
  readonly prevHash: string;
  readonly hash: string;
}

/** Port to the append-only audit trail (FR-052, GOV-02). There is no update or delete. */
export interface AuditLog {
  append(event: NewAuditEvent): Promise<AuditEvent>;
  listByCase(caseId: string): Promise<AuditEvent[]>;
  /** Recomputes the hash chain; returns the first broken sequence number, if any. */
  verify(): Promise<{ ok: boolean; events: number; brokenAt?: number }>;
}
