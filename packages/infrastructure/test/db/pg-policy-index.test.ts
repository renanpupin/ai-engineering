// covers: FR-010, FR-011, ADR-0007 (pgvector), SEC-09 (version filter) — real SQL on PGlite + pgvector
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { IngestPolicy } from "@lumen/application";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { HashingEmbedder, PgPolicyIndex, runMigrations, type SqlClient } from "../../src";
import { createPgliteClient } from "../support/pglite-client";

const root = join(import.meta.dirname, "..", "..", "..", "..");
const policy = readFileSync(join(root, "data", "policy", "credit-policy-2026.1.md"), "utf8");
const embedder = new HashingEmbedder(768);

describe("PgPolicyIndex", () => {
  let db: SqlClient;
  let index: PgPolicyIndex;

  beforeAll(async () => {
    db = await createPgliteClient();
    await runMigrations(db, join(root, "infra", "db", "migrations"));
    index = new PgPolicyIndex(db);
    await new IngestPolicy({
      embedder,
      index,
      chunking: { maxTokens: 400, overlapParagraphs: 1 },
      batchSize: 8,
    }).execute({
      markdown: policy,
      contentSha256: createHash("sha256").update(policy).digest("hex"),
    });
  }, 60_000);

  afterAll(() => db.close());

  it("applies migrations only once", async () => {
    await expect(runMigrations(db, join(root, "infra", "db", "migrations"))).resolves.toEqual([]);
  });

  it("reports the latest ingested version", async () => {
    await expect(index.latestVersion()).resolves.toBe("2026.1");
  });

  it("finds the DSCR section by vector similarity", async () => {
    const [query] = await embedder.embed(["minimum debt service coverage ratio DSCR"], "query");

    const results = await index.searchByVector(query ?? [], "2026.1", 3);

    expect(results[0]?.chunk.sectionId).toBe("4.2");
    expect(results[0]?.score).toBeGreaterThan(results[2]?.score ?? 1);
  });

  it("finds sections by full-text search with OR semantics", async () => {
    const results = await index.searchByText(
      "What collateral is accepted for large loans?",
      "2026.1",
      5,
    );

    expect(results.map((r) => r.chunk.sectionId)).toContain("6.3");
  });

  it("never returns chunks from another version", async () => {
    const [query] = await embedder.embed(["debt service coverage"], "query");

    await expect(index.searchByVector(query ?? [], "1999.1", 5)).resolves.toEqual([]);
  });

  it("re-ingesting a version replaces its chunks", async () => {
    const before = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM policy_chunks");
    await new IngestPolicy({
      embedder,
      index,
      chunking: { maxTokens: 400, overlapParagraphs: 1 },
      batchSize: 8,
    }).execute({ markdown: policy, contentSha256: "again" });
    const after = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM policy_chunks");

    expect(after.rows[0]?.n).toBe(before.rows[0]?.n);
  }, 30_000);
});
