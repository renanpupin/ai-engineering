import { createHash, randomUUID } from "node:crypto";
import type { AuditEvent, AuditLog, NewAuditEvent } from "@lumen/application";
import type { SqlClient } from "./sql-client";

interface AuditRow {
  seq: string | number;
  event_id: string;
  occurred_at: Date | string;
  actor: AuditEvent["actor"] | string;
  action: AuditEvent["action"];
  case_id: string | null;
  trace_id: string | null;
  input_sha256: string | null;
  output_ref: string | null;
  versions: AuditEvent["versions"] | string;
  details: AuditEvent["details"] | string;
  prev_hash: string;
  hash: string;
}

export const GENESIS_HASH = "0".repeat(64);

const json = <T>(v: T | string): T => (typeof v === "string" ? (JSON.parse(v) as T) : v);

/** JSON with sorted keys, so the hash does not depend on key order. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_k, v: unknown) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
}

/** hash = sha256(prev_hash + canonical event body). */
export function chainHash(
  prevHash: string,
  event: Omit<AuditEvent, "seq" | "prevHash" | "hash">,
): string {
  return createHash("sha256").update(prevHash).update(canonical(event)).digest("hex");
}

const toEvent = (row: AuditRow): AuditEvent => ({
  seq: Number(row.seq),
  eventId: row.event_id,
  occurredAt: new Date(row.occurred_at).toISOString(),
  actor: json(row.actor),
  action: row.action,
  caseId: row.case_id,
  traceId: row.trace_id,
  inputSha256: row.input_sha256,
  outputRef: row.output_ref,
  versions: json(row.versions),
  details: json(row.details),
  prevHash: row.prev_hash,
  hash: row.hash,
});

const body = ({ seq: _s, prevHash: _p, hash: _h, ...rest }: AuditEvent) => rest;

/**
 * Append-only audit log on PostgreSQL. The table rejects UPDATE, DELETE and TRUNCATE with a
 * trigger (migration 003); appends are serialized with an advisory lock to keep the hash chain linear.
 */
export class PgAuditLog implements AuditLog {
  constructor(
    private readonly db: SqlClient,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async append(input: NewAuditEvent): Promise<AuditEvent> {
    return this.db.transaction(async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock(7426001)");
      const last = await tx.query<{ hash: string }>(
        "SELECT hash FROM audit_events ORDER BY seq DESC LIMIT 1",
      );
      const prevHash = last.rows[0]?.hash ?? GENESIS_HASH;
      const event = {
        eventId: randomUUID(),
        occurredAt: this.now().toISOString(),
        actor: input.actor,
        action: input.action,
        caseId: input.caseId ?? null,
        traceId: input.traceId ?? null,
        inputSha256: input.inputSha256 ?? null,
        outputRef: input.outputRef ?? null,
        versions: input.versions ?? {},
        details: input.details ?? {},
      };
      const hash = chainHash(prevHash, event);
      const { rows } = await tx.query<AuditRow>(
        `INSERT INTO audit_events (event_id, occurred_at, actor, action, case_id, trace_id, input_sha256,
           output_ref, versions, details, prev_hash, hash)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)
         RETURNING *`,
        [
          event.eventId,
          event.occurredAt,
          JSON.stringify(event.actor),
          event.action,
          event.caseId,
          event.traceId,
          event.inputSha256,
          event.outputRef,
          JSON.stringify(event.versions),
          JSON.stringify(event.details),
          prevHash,
          hash,
        ],
      );
      return toEvent(rows[0] as AuditRow);
    });
  }

  async listByCase(caseId: string): Promise<AuditEvent[]> {
    const { rows } = await this.db.query<AuditRow>(
      "SELECT * FROM audit_events WHERE case_id = $1 ORDER BY seq",
      [caseId],
    );
    return rows.map(toEvent);
  }

  async verify(): Promise<{ ok: boolean; events: number; brokenAt?: number }> {
    const { rows } = await this.db.query<AuditRow>("SELECT * FROM audit_events ORDER BY seq");
    let prev = GENESIS_HASH;
    for (const row of rows) {
      const event = toEvent(row);
      if (event.prevHash !== prev || chainHash(prev, body(event)) !== event.hash) {
        return { ok: false, events: rows.length, brokenAt: event.seq };
      }
      prev = event.hash;
    }
    return { ok: true, events: rows.length };
  }
}
