import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { IngestPolicy, type OrchestratorDeps, PolicyRetriever } from "@lumen/application";
import {
  Cassette,
  chunkingSettings,
  createLLMGateway,
  FilePromptRegistry,
  HashingEmbedder,
  loadAgentsConfig,
  loadModelsConfig,
  loadPricing,
  loadRetrievalConfig,
  loadToolsConfig,
  McpToolGateway,
  PgPolicyIndex,
  RecordingLLMProvider,
  type RecordingMode,
  RecordingToolGateway,
  retrievalSettings,
  runMigrations,
} from "@lumen/infrastructure";
import { createPgliteClient } from "./pglite";

export const ROOT = resolve(import.meta.dirname, "..", "..");
export const RECORDINGS_DIR = join(ROOT, "evals", "recordings");
/** Similarity threshold for the hashing embedder (see ADR-0014). */
export const OFFLINE_MIN_SIMILARITY = 0.12;

const quiet = { info() {}, warn() {}, error() {} };

/**
 * Deterministic retrieval for evals: PGlite + pgvector + hashing embedder over the committed
 * policy. Agent evals measure agent behavior; retrieval quality has its own eval (EV-01).
 */
export async function createOfflineRetriever() {
  const config = await loadRetrievalConfig(join(ROOT, "config", "retrieval.yaml"));
  const db = await createPgliteClient();
  await runMigrations(db, join(ROOT, "infra", "db", "migrations"));
  const index = new PgPolicyIndex(db);
  const embedder = new HashingEmbedder(config.embedding.dimensions);
  const markdown = readFileSync(join(ROOT, "data", "policy", "credit-policy-2026.1.md"), "utf8");
  await new IngestPolicy({
    embedder,
    index,
    chunking: chunkingSettings(config),
    batchSize: 16,
  }).execute({
    markdown,
    contentSha256: createHash("sha256").update(markdown).digest("hex"),
  });
  const retriever = new PolicyRetriever({
    embedder,
    index,
    settings: { ...retrievalSettings(config), minSimilarity: OFFLINE_MIN_SIMILARITY },
  });
  return { retriever, close: () => db.close() };
}

/** Models and tools for a suite, wrapped in record/replay (ADR-0017). */
export async function createHarness(options: {
  suite: string;
  mode: RecordingMode;
  profile: string;
}) {
  if (existsSync(join(ROOT, ".env"))) process.loadEnvFile(join(ROOT, ".env"));
  const configDir = join(ROOT, "config");
  const cassette = new Cassette(join(RECORDINGS_DIR, `${options.suite}.${options.profile}.jsonl`));
  const live = options.mode !== "replay";

  const liveLlm = live
    ? createLLMGateway({
        config: await loadModelsConfig(join(configDir, "models.yaml")),
        prices: await loadPricing(join(configDir, "pricing.yaml")),
        profile: options.profile,
        logger: quiet,
        ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
        ...(process.env.ANTHROPIC_API_KEY
          ? { anthropicApiKey: process.env.ANTHROPIC_API_KEY }
          : {}),
      })
    : undefined;

  let mcp: McpToolGateway | undefined;
  if (live) {
    const tools = await loadToolsConfig(join(configDir, "tools.yaml"));
    const servers = Object.fromEntries(
      Object.entries(tools.servers).map(([name, s]) => [
        name,
        s.transport === "stdio" ? { ...s, cwd: ROOT } : s,
      ]),
    );
    mcp = new McpToolGateway(servers, { timeoutMs: tools.timeout_ms });
  }

  const agents = await loadAgentsConfig(join(configDir, "agents.yaml"));
  const prompts = new FilePromptRegistry(join(ROOT, "prompts"));
  const llm = new RecordingLLMProvider(liveLlm, cassette, options.mode);
  const tools = new RecordingToolGateway(mcp, cassette, options.mode);

  const orchestratorDeps = async (): Promise<{
    deps: OrchestratorDeps;
    close: () => Promise<void>;
  }> => {
    const { retriever, close } = await createOfflineRetriever();
    return {
      deps: {
        llm,
        prompts,
        promptRefs: agents.prompts,
        retriever,
        tools,
        escalation: {
          version: agents.escalation.version,
          minConfidence: agents.escalation.min_confidence,
          maxAutoAmount: agents.escalation.max_auto_amount,
        },
        limits: {
          maxSteps: agents.limits.max_steps,
          maxTokensPerCase: agents.limits.max_tokens_per_case,
        },
      },
      close,
    };
  };

  return {
    cassette,
    llm,
    tools,
    prompts,
    agents,
    orchestratorDeps,
    close: async () => mcp?.close(),
  };
}
