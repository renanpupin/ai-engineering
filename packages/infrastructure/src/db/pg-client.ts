import pg from "pg";
import type { SqlClient, SqlQueryable } from "./sql-client";

/** SqlClient backed by a `pg` connection pool (PostgreSQL + pgvector in docker-compose). */
export function createPgClient(connectionString: string): SqlClient {
  const pool = new pg.Pool({ connectionString, max: 10 });
  const queryable = (q: pg.Pool | pg.PoolClient): SqlQueryable => ({
    query: async (text, params) => q.query(text, params ? [...params] : undefined),
  });

  return {
    ...queryable(pool),
    exec: async (sql) => {
      await pool.query(sql);
    },
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(queryable(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
