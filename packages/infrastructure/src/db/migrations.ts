import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SqlClient } from "./sql-client";

/**
 * Applies `*.sql` files from a directory in name order, once each, tracking them in
 * `schema_migrations`. Deliberately minimal: forward-only, one transaction per file.
 */
export async function runMigrations(client: SqlClient, dir: string): Promise<string[]> {
  await client.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())",
  );
  const { rows } = await client.query<{ name: string }>("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  const newlyApplied: string[] = [];
  for (const file of files.filter((f) => !applied.has(f))) {
    const sql = await readFile(join(dir, file), "utf8");
    await client.exec(
      `BEGIN;\n${sql}\nINSERT INTO schema_migrations (name) VALUES ('${file}');\nCOMMIT;`,
    );
    newlyApplied.push(file);
  }
  return newlyApplied;
}
