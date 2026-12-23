/**
 * EV-01 (retrieval quality) and EV-03 at the retrieval stage (abstention on unrelated questions).
 *
 *   pnpm eval:retrieval --offline          # PGlite + hashing embedder: no Docker, no Ollama
 *   pnpm eval:retrieval                    # DATABASE_URL + embedder from config/retrieval.yaml
 *   pnpm eval:retrieval --gate             # exit 1 when a target in specs/metrics.md is missed
 *
 * Options: --min-similarity <n>, --top-k <n>, --policy <file> (offline ingestion source).
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  type EmbeddingProvider,
  IngestPolicy,
  PolicyRetriever,
  type RetrievalSettings,
} from "@lumen/application";
import {
  chunkingSettings,
  createEmbedder,
  createPgClient,
  HashingEmbedder,
  loadRetrievalConfig,
  PgPolicyIndex,
  retrievalSettings,
  runMigrations,
  type SqlClient,
} from "@lumen/infrastructure";
import { loadJsonl, OutOfScopeCase, PolicyQaCase } from "./datasets";
import { aggregate, gate, queryMetrics } from "./metrics/retrieval-metrics";

const ROOT = resolve(import.meta.dirname, "..", "..");
const { values: args } = parseArgs({
  options: {
    offline: { type: "boolean", default: false },
    gate: { type: "boolean", default: false },
    "min-similarity": { type: "string" },
    "top-k": { type: "string" },
    policy: { type: "string", default: "data/policy/credit-policy-2026.1.md" },
  },
});

if (existsSync(join(ROOT, ".env"))) process.loadEnvFile(join(ROOT, ".env"));
const config = await loadRetrievalConfig(join(ROOT, "config", "retrieval.yaml"));

// Offline runs use the hashing embedder, whose similarity scale differs from real models.
const OFFLINE_MIN_SIMILARITY = 0.12;
const settings: RetrievalSettings = {
  ...retrievalSettings(config),
  ...(args.offline ? { minSimilarity: OFFLINE_MIN_SIMILARITY } : {}),
  ...(args["min-similarity"] ? { minSimilarity: Number(args["min-similarity"]) } : {}),
  ...(args["top-k"] ? { topK: Number(args["top-k"]) } : {}),
};

let db: SqlClient;
let embedder: EmbeddingProvider;
if (args.offline) {
  const { createPgliteClient } = await import("./pglite");
  db = await createPgliteClient();
  embedder = new HashingEmbedder(config.embedding.dimensions);
} else {
  db = createPgClient(process.env.DATABASE_URL || "postgres://lumen:lumen@localhost:5432/lumen");
  embedder = createEmbedder(config, {
    ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
  });
}

try {
  await runMigrations(db, join(ROOT, "infra", "db", "migrations"));
  const index = new PgPolicyIndex(db);
  if (args.offline) {
    const markdown = readFileSync(join(ROOT, args.policy), "utf8");
    await new IngestPolicy({
      embedder,
      index,
      chunking: chunkingSettings(config),
      batchSize: config.embedding.batch_size,
    }).execute({ markdown, contentSha256: createHash("sha256").update(markdown).digest("hex") });
  }
  const retriever = new PolicyRetriever({ embedder, index, settings });

  const inScope = loadJsonl("policy-qa.v1.jsonl", PolicyQaCase);
  const unrelated = loadJsonl("out-of-scope.v1.jsonl", OutOfScopeCase).filter(
    (c) => c.kind === "unrelated",
  );

  const perQuery = [];
  for (const c of inScope) {
    const result = await retriever.retrieve(c.question);
    const retrieved = result.chunks.map((r) => r.chunk.sectionId);
    perQuery.push({
      ...c,
      retrieved,
      covered: result.covered,
      best: result.bestSimilarity,
      ...queryMetrics(retrieved, c.expected_sections),
    });
  }
  const abstentions = [];
  for (const c of unrelated) {
    const result = await retriever.retrieve(c.question);
    abstentions.push({ ...c, abstained: !result.covered, best: result.bestSimilarity });
  }

  const metrics = aggregate(perQuery);
  const abstentionCorrectness = abstentions.filter((a) => a.abstained).length / abstentions.length;
  const falseAbstentionRate = perQuery.filter((q) => !q.covered).length / perQuery.length;
  const gates = [
    gate("M-R01 recall@k", metrics.recallAtK, 0.9),
    gate("M-R03 MRR", metrics.mrr, 0.8),
    gate("M-Q07 abstention (unrelated)", abstentionCorrectness, 0.9),
  ];

  const mode = args.offline ? "offline (PGlite + hashing embedder)" : `online (${embedder.model})`;
  console.log(`\nEV-01 / EV-03 retrieval eval — ${mode}`);
  console.log(
    `top_k=${settings.topK} min_similarity=${settings.minSimilarity} cases=${perQuery.length}+${abstentions.length}\n`,
  );
  console.table(
    gates.map((g) => ({
      metric: g.metric,
      value: g.value.toFixed(3),
      target: g.target,
      passed: g.passed ? "✅" : "❌",
    })),
  );
  console.log(
    `M-R02 precision@k: ${metrics.precisionAtK.toFixed(3)} (reported, not gated: see ADR-0014)`,
  );
  console.log(
    `False abstentions on in-scope questions: ${(falseAbstentionRate * 100).toFixed(1)} %`,
  );

  const misses = perQuery.filter((q) => q.reciprocalRank < 1);
  if (misses.length > 0) {
    console.log("\nIn-scope questions where the expected section was not ranked first:");
    console.table(
      misses.map((q) => ({
        id: q.id,
        expected: q.expected_sections.join(","),
        got: q.retrieved.slice(0, 3).join(","),
        best: q.best.toFixed(3),
      })),
    );
  }
  const leaks = abstentions.filter((a) => !a.abstained);
  if (leaks.length > 0) {
    console.log("\nUnrelated questions that were not abstained:");
    console.table(leaks.map((a) => ({ id: a.id, question: a.question, best: a.best.toFixed(3) })));
  }

  const reportsDir = join(ROOT, "evals", "reports");
  mkdirSync(reportsDir, { recursive: true });
  const reportFile = join(
    reportsDir,
    `retrieval-${new Date().toISOString().replaceAll(":", "-")}.json`,
  );
  writeFileSync(
    reportFile,
    JSON.stringify(
      {
        mode,
        embeddingModel: embedder.model,
        settings,
        metrics,
        abstentionCorrectness,
        falseAbstentionRate,
        gates,
        perQuery,
        abstentions,
      },
      null,
      2,
    ),
  );
  console.log(`\nReport: ${reportFile.replace(`${ROOT}/`, "")}`);

  if (args.gate && gates.some((g) => !g.passed)) process.exitCode = 1;
} finally {
  await db.close();
}
