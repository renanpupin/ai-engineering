import type { CaseRecord, CaseRepository } from "@lumen/application";
import type { SqlClient } from "./sql-client";

interface CaseRow {
  case_id: string;
  idempotency_key: string;
  submitted_by: string | null;
  submission: CaseRecord["submission"] | string;
  snapshot: CaseRecord["snapshot"] | string;
  artifacts: CaseRecord["artifacts"] | string;
  created_at: Date | string;
  updated_at: Date | string;
}

const json = <T>(value: T | string): T =>
  typeof value === "string" ? (JSON.parse(value) as T) : value;
const iso = (value: Date | string) => new Date(value).toISOString();

const toRecord = (row: CaseRow): CaseRecord => ({
  id: row.case_id,
  idempotencyKey: row.idempotency_key,
  submittedBy: row.submitted_by ?? null,
  submission: json(row.submission),
  snapshot: json(row.snapshot),
  artifacts: json(row.artifacts),
  createdAt: iso(row.created_at),
  updatedAt: iso(row.updated_at),
});

/** CaseRepository on PostgreSQL; also the work queue for agent workers (ADR-0016). */
export class PgCaseRepository implements CaseRepository {
  constructor(
    private readonly db: SqlClient,
    private readonly leaseMinutes = 10,
  ) {}

  async create(record: CaseRecord): Promise<{ record: CaseRecord; created: boolean }> {
    const { rows } = await this.db.query<CaseRow>(
      `INSERT INTO cases (case_id, idempotency_key, status, submission, snapshot, artifacts, created_at, updated_at, submitted_by)
       VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7, $8, $9)
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING *`,
      [
        record.id,
        record.idempotencyKey,
        record.snapshot.status,
        JSON.stringify(record.submission),
        JSON.stringify(record.snapshot),
        JSON.stringify(record.artifacts),
        record.createdAt,
        record.updatedAt,
        record.submittedBy ?? null,
      ],
    );
    if (rows[0]) return { record: toRecord(rows[0]), created: true };
    const existing = await this.db.query<CaseRow>(
      "SELECT * FROM cases WHERE idempotency_key = $1",
      [record.idempotencyKey],
    );
    if (!existing.rows[0]) throw new Error("Idempotency conflict but no existing case found.");
    return { record: toRecord(existing.rows[0]), created: false };
  }

  async get(id: string): Promise<CaseRecord | null> {
    const { rows } = await this.db.query<CaseRow>("SELECT * FROM cases WHERE case_id = $1", [id]);
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async save(record: CaseRecord): Promise<void> {
    await this.db.query(
      `UPDATE cases SET status = $2, snapshot = $3::jsonb, artifacts = $4::jsonb, updated_at = $5
       WHERE case_id = $1`,
      [
        record.id,
        record.snapshot.status,
        JSON.stringify(record.snapshot),
        JSON.stringify(record.artifacts),
        record.updatedAt,
      ],
    );
  }

  async claimNext(): Promise<CaseRecord | null> {
    const { rows } = await this.db.query<CaseRow>(
      `UPDATE cases SET claimed_at = now()
       WHERE case_id = (
         SELECT case_id FROM cases
         WHERE status = 'received'
           AND (claimed_at IS NULL OR claimed_at < now() - make_interval(mins => $1))
         ORDER BY created_at
         FOR UPDATE SKIP LOCKED
         LIMIT 1
       )
       RETURNING *`,
      [this.leaseMinutes],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }
}
