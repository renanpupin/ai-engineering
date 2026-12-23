import { randomUUID } from "node:crypto";
import { join } from "node:path";
import {
  AnswerPolicyQuestion,
  type AuditLog,
  type Authenticator,
  type CaseRepository,
  DecideCase,
  type EmbeddingProvider,
  IngestPolicy,
  type LLMProvider,
  Orchestrator,
  PolicyRetriever,
  ProcessCase,
  type RetrievalSettings,
  SubmitCase,
  type ToolGateway,
} from "@lumen/application";
import {
  chunkingSettings,
  createEmbedder,
  createLLMGateway,
  createPgClient,
  FilePromptRegistry,
  LLMReranker,
  type Logger,
  loadAgentsConfig,
  loadAuthConfig,
  loadModelsConfig,
  loadPricing,
  loadRetrievalConfig,
  loadToolsConfig,
  McpToolGateway,
  PgAuditLog,
  PgCaseRepository,
  PgPolicyIndex,
  retrievalSettings,
  runMigrations,
  type SqlClient,
  StaticTokenAuthenticator,
} from "@lumen/infrastructure";
import { type Env, REPO_ROOT } from "./env";

export interface Readiness {
  readonly ready: boolean;
  readonly checks: Record<string, "ok" | string>;
}

export interface Services {
  readonly answerPolicyQuestion: AnswerPolicyQuestion;
  readonly ingestPolicy: IngestPolicy;
  readonly retriever: PolicyRetriever;
  readonly cases: CaseRepository;
  readonly submitCase: SubmitCase;
  readonly processCase: ProcessCase;
  readonly decideCase: DecideCase;
  readonly audit: AuditLog;
  readonly authenticator: Authenticator;
  readonly workerPollIntervalMs: number;
  readiness(): Promise<Readiness>;
  close(): Promise<void>;
}

/** Test and tooling seams: replace adapters without touching the wiring. */
export interface Overrides {
  readonly llm?: LLMProvider;
  readonly db?: SqlClient;
  readonly embedder?: EmbeddingProvider;
  readonly retrieval?: Partial<RetrievalSettings>;
  readonly tools?: ToolGateway;
  readonly authenticator?: Authenticator;
}

/** Composition root: the only place that knows which adapters implement which ports. */
export async function createServices(
  env: Env,
  logger: Logger,
  overrides: Overrides = {},
): Promise<Services> {
  const retrievalConfig = await loadRetrievalConfig(join(env.configDir, "retrieval.yaml"));
  const agentsConfig = await loadAgentsConfig(join(env.configDir, "agents.yaml"));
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

  const mcp = overrides.tools ? undefined : await createToolGateway(env);
  const tools = overrides.tools ?? (mcp as ToolGateway);
  const cases = new PgCaseRepository(db, agentsConfig.worker.lease_minutes);
  const audit = new PgAuditLog(db);
  const authenticator =
    overrides.authenticator ??
    new StaticTokenAuthenticator(await loadAuthConfig(join(env.configDir, "auth.yaml")));
  const orchestrator = new Orchestrator({
    llm,
    prompts,
    promptRefs: agentsConfig.prompts,
    retriever,
    tools,
    escalation: {
      version: agentsConfig.escalation.version,
      minConfidence: agentsConfig.escalation.min_confidence,
      maxAutoAmount: agentsConfig.escalation.max_auto_amount,
    },
    limits: {
      maxSteps: agentsConfig.limits.max_steps,
      maxTokensPerCase: agentsConfig.limits.max_tokens_per_case,
    },
  });

  return {
    retriever,
    cases,
    audit,
    authenticator,
    submitCase: new SubmitCase({ repo: cases, audit, newId: () => `case_${randomUUID()}` }),
    processCase: new ProcessCase({ repo: cases, orchestrator, audit }),
    decideCase: new DecideCase({ repo: cases, audit }),
    workerPollIntervalMs: agentsConfig.worker.poll_interval_ms,
    answerPolicyQuestion: new AnswerPolicyQuestion({
      llm,
      prompts,
      promptRef: env.policyAnswerPrompt,
      retriever,
      audit,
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
    async close() {
      await mcp?.close();
      await db.close();
    },
  };
}

async function createToolGateway(env: Env): Promise<McpToolGateway> {
  const config = await loadToolsConfig(join(env.configDir, "tools.yaml"));
  const servers = Object.fromEntries(
    Object.entries(config.servers).map(([name, server]) => [
      name,
      server.transport === "stdio" ? { ...server, cwd: REPO_ROOT } : server,
    ]),
  );
  return new McpToolGateway(servers, { timeoutMs: config.timeout_ms });
}
