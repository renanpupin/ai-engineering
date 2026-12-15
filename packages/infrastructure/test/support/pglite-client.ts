import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import type { SqlClient } from "../../src";

/** In-process PostgreSQL with pgvector (WASM), so SQL adapters are tested for real without Docker. */
export async function createPgliteClient(): Promise<SqlClient> {
  const db = await PGlite.create({ extensions: { vector } });
  return {
    query: async (text, params) => db.query(text, params ? [...params] : undefined),
    exec: async (sql) => {
      await db.exec(sql);
    },
    transaction: (fn) =>
      db.transaction((tx) =>
        fn({ query: async (text, params) => tx.query(text, params ? [...params] : undefined) }),
      ),
    close: () => db.close(),
  };
}
