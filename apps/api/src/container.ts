import { join } from "node:path";
import {
  AnswerPolicyQuestion,
  type EmbeddingProvider,
  IngestPolicy,
  type LLMProvider,
  PolicyRetriever,
  type RetrievalSettings,
} from "@lumen/application";
import {
  chunkingSettings,
  createEmbedder,
  createLLMGateway,
  createPgClient,
  FilePromptRegistry,
  LLMReranker,
  type Logger,
  loadModelsConfig,
  loadPricing,
  loadRetrievalConfig,
  PgPolicyIndex,
  retrievalSettings,
  runMigrations,
  type SqlClient,
} from "@lumen/infrastructure";
import type { Env } from "./env";

export interface Readiness {
  readonly ready: boolean;
  readonly checks: Record<string, "ok" | string>;
}

export interface Services {
  readonly answerPolicyQuestion: AnswerPolicyQuestion;
  readonly ingestPolicy: IngestPolicy;
  readonly retriever: PolicyRetriever;
  readiness(): Promise<Readiness>;
  close(): Promise<void>;
}

/** Test and tooling seams: replace adapters without touching the wiring. */
export interface Overrides {
  readonly llm?: LLMProvider;
  readonly db?: SqlClient;
  readonly embedder?: EmbeddingProvider;
  readonly retrieval?: Partial<RetrievalSettings>;
}

/** Composition root: the only place that knows which adapters implement which ports. */
export async function createServices(
  env: Env,
  logger: Logger,
  overrides: Overrides = {},
): Promise<Services> {
  const retrievalConfig = await loadRetrievalConfig(join(env.configDir, "retrieval.yaml"));
  const prompts = new FilePromptRegistry(env.promptsDir);

  const llm =
    overrides.llm ??
    createLLMGateway({
      config: await loadModelsConfig(join(env.configDir, "models.yaml")),
      prices: await loadPricing(join(env.configDir, "pricing.yaml")),
      profile: env.modelProfile,
      logger,
      ollamaBaseUrl: env.ollamaBaseUrl,
      ...(env.anthropicApiKey ? { anthropicApiKey: env.anthropicApiKey } : {}),
    });

  const db = overrides.db ?? createPgClient(env.databaseUrl);
  await runMigrations(db, env.migrationsDir);
  const index = new PgPolicyIndex(db);
  const embedder =
    overrides.embedder ?? createEmbedder(retrievalConfig, { ollamaBaseUrl: env.ollamaBaseUrl });

  const retriever = new PolicyRetriever({
    embedder,
    index,
    settings: { ...retrievalSettings(retrievalConfig), ...overrides.retrieval },
    ...(retrievalConfig.rerank.enabled
      ? { reranker: new LLMReranker({ llm, prompts, promptRef: retrievalConfig.rerank.prompt }) }
      : {}),
  });

  return {
    retriever,
    answerPolicyQuestion: new AnswerPolicyQuestion({
      llm,
      prompts,
      promptRef: env.policyAnswerPrompt,
      retriever,
    }),
    ingestPolicy: new IngestPolicy({
      embedder,
      index,
      chunking: chunkingSettings(retrievalConfig),
      batchSize: retrievalConfig.embedding.batch_size,
    }),
    async readiness() {
      const checks: Record<string, string> = {};
      try {
        await db.query("SELECT 1");
        checks.database = "ok";
        checks.policy = (await index.latestVersion()) ? "ok" : "no policy ingested";
      } catch (error) {
        checks.database = (error as Error).message;
      }
      return { ready: Object.values(checks).every((c) => c === "ok"), checks };
    },
    close: () => db.close(),
  };
}
