import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import type { Authenticator, LLMProvider, ToolGateway } from "@lumen/application";
import { HashingEmbedder, type SqlClient } from "@lumen/infrastructure";
import { createServices } from "../../src/container";
import { REPO_ROOT, readEnv } from "../../src/env";

/** Development tokens from config/auth.yaml. */
export const TOKENS = {
  analyst: "dev-analyst-token",
  reviewer: "dev-reviewer-token",
  admin: "dev-admin-token",
  auditor: "dev-auditor-token",
} as const;

export const bearer = (role: keyof typeof TOKENS) => ({ authorization: `Bearer ${TOKENS[role]}` });

export const silentLogger = { info() {}, warn() {}, error() {} };

export async function pgliteClient(): Promise<SqlClient> {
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

/** Real wiring with an in-process database, offline embeddings and a fake model. */
export async function testServices(
  llm: LLMProvider,
  options: { ingest?: boolean; tools?: ToolGateway; authenticator?: Authenticator } = {},
) {
  const services = await createServices(readEnv({}), silentLogger, {
    llm,
    db: await pgliteClient(),
    embedder: new HashingEmbedder(768),
    retrieval: { minSimilarity: 0.1 },
    tools: options.tools ?? { call: () => Promise.reject(new Error("no tools in this test")) },
    ...(options.authenticator ? { authenticator: options.authenticator } : {}),
  });
  if (options.ingest ?? true) {
    const markdown = readFileSync(
      join(REPO_ROOT, "data", "policy", "credit-policy-2026.1.md"),
      "utf8",
    );
    await services.ingestPolicy.execute({
      markdown,
      contentSha256: createHash("sha256").update(markdown).digest("hex"),
    });
  }
  return services;
}
