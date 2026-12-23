// covers: FR-052, GOV-02 (append-only), GOV-03 (event fields), tamper evidence — real SQL on PGlite
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GENESIS_HASH, PgAuditLog, runMigrations, type SqlClient } from "../../src";
import { createPgliteClient } from "../support/pglite-client";

const root = join(import.meta.dirname, "..", "..", "..", "..");

describe("PgAuditLog", () => {
  let db: SqlClient;
  let log: PgAuditLog;

  beforeAll(async () => {
    db = await createPgliteClient();
    await runMigrations(db, join(root, "infra", "db", "migrations"));
    log = new PgAuditLog(db);
  });
  afterAll(() => db.close());

  it("appends events chained by hash and lists them per case", async () => {
    const first = await log.append({
      actor: { kind: "user", id: "ana", role: "analyst" },
      action: "case.submitted",
      caseId: "case_1",
      traceId: "req-1",
      inputSha256: "a".repeat(64),
    });
    const second = await log.append({
      actor: { kind: "agent", id: "orchestrator", version: "p@1" },
      action: "case.processed",
      caseId: "case_1",
      versions: { policy: "2026.1" },
      details: { status: "recommended" },
    });
    await log.append({ actor: { kind: "system", id: "x" }, action: "access.denied" });

    expect(first.prevHash).toBe(GENESIS_HASH);
    expect(second.prevHash).toBe(first.hash);
    expect((await log.listByCase("case_1")).map((e) => e.action)).toEqual([
      "case.submitted",
      "case.processed",
    ]);
    expect(await log.verify()).toEqual({ ok: true, events: 3 });
  });

  it("rejects UPDATE, DELETE and TRUNCATE at the database level", async () => {
    await expect(db.query("UPDATE audit_events SET action = 'x'")).rejects.toThrow(/append-only/);
    await expect(db.query("DELETE FROM audit_events")).rejects.toThrow(/append-only/);
    await expect(db.query("TRUNCATE audit_events")).rejects.toThrow(/append-only/);
  });

  it("detects a row changed behind the application's back", async () => {
    // Simulate tampering by someone with superuser access: bypass the trigger and edit a row.
    await db.exec(
      "ALTER TABLE audit_events DISABLE TRIGGER audit_events_no_update; " +
        `UPDATE audit_events SET details = '{"status":"decided"}' WHERE seq = 2; ` +
        "ALTER TABLE audit_events ENABLE TRIGGER audit_events_no_update;",
    );
    expect(await log.verify()).toEqual({ ok: false, events: 3, brokenAt: 2 });
  });
});
