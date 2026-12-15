/** The subset of SQL access the adapters need; satisfied by `pg` and by PGlite in tests. */
export interface SqlQueryable {
  query<R extends object = Record<string, unknown>>(
    text: string,
    params?: readonly unknown[],
  ): Promise<{ rows: R[] }>;
}

export interface SqlClient extends SqlQueryable {
  /** Runs one or more statements without parameters (migrations). */
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: SqlQueryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** pgvector literal: '[0.1,0.2,...]'. */
export const toVectorLiteral = (v: readonly number[]): string => `[${v.join(",")}]`;
