// covers: FR-030, NFR-R04 (idempotency), ADR-0016 (queue with SKIP LOCKED) — real SQL on PGlite
import { join } from "node:path";
import { type CaseRecord, emptyArtifacts } from "@lumen/application";
import type { CaseSubmission } from "@lumen/contracts";
import { Case } from "@lumen/domain";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PgCaseRepository, runMigrations, type SqlClient } from "../../src";
import { createPgliteClient } from "../support/pglite-client";

const root = join(import.meta.dirname, "..", "..", "..", "..");
const submission = {
  applicant: { business_name: "B", sector: "S", country: "PT" },
  requested_amount: 1000,
  term_months: 12,
  purpose: "p",
  documents: [{ type: "other", content: "c" }],
} as CaseSubmission;

const record = (id: string, key: string, createdAt: string): CaseRecord => ({
  id,
  idempotencyKey: key,
  submission,
  snapshot: Case.receive(id).toSnapshot(),
  artifacts: emptyArtifacts(),
  createdAt,
  updatedAt: createdAt,
});

describe("PgCaseRepository", () => {
  let db: SqlClient;
  let repo: PgCaseRepository;

  beforeAll(async () => {
    db = await createPgliteClient();
    await runMigrations(db, join(root, "infra", "db", "migrations"));
    repo = new PgCaseRepository(db);
  }, 60_000);

  afterAll(() => db.close());

  it("creates a case and returns the existing one for a reused idempotency key", async () => {
    const first = await repo.create(record("c1", "key-1", "2026-12-01T10:00:00.000Z"));
    const again = await repo.create(record("c-other", "key-1", "2026-12-01T10:05:00.000Z"));

    expect(first.created).toBe(true);
    expect(again).toMatchObject({ created: false, record: { id: "c1" } });
    expect(await repo.get("c1")).toEqual(first.record);
  });

  it("saves status, snapshot and artifacts", async () => {
    const current = (await repo.get("c1")) as CaseRecord;
    const kase = Case.rehydrate(current.snapshot);
    kase.startProcessing();

    await repo.save({
      ...current,
      snapshot: kase.toSnapshot(),
      artifacts: { ...current.artifacts, versions: { policy: "2026.1" } },
      updatedAt: "2026-12-01T11:00:00.000Z",
    });

    expect(await repo.get("c1")).toMatchObject({
      snapshot: { status: "processing" },
      artifacts: { versions: { policy: "2026.1" } },
      updatedAt: "2026-12-01T11:00:00.000Z",
    });
  });

  it("claims the oldest received case once, then nothing while it is leased", async () => {
    await repo.create(record("c2", "key-2", "2026-12-02T10:00:00.000Z"));
    await repo.create(record("c3", "key-3", "2026-12-03T10:00:00.000Z"));

    const first = await repo.claimNext();
    const second = await repo.claimNext();
    const third = await repo.claimNext();

    expect([first?.id, second?.id, third]).toEqual(["c2", "c3", null]);
  });
});
