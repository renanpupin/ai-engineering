import { existsSync } from "node:fs";
import { join, resolve } from "node:path";

/** Repository root, where config/, prompts/, data/ and infra/ live. */
export const REPO_ROOT = resolve(import.meta.dirname, "..", "..", "..");

export interface Env {
  readonly modelProfile: string;
  readonly ollamaBaseUrl: string;
  readonly anthropicApiKey: string | undefined;
  readonly databaseUrl: string;
  readonly configDir: string;
  readonly promptsDir: string;
  readonly migrationsDir: string;
  readonly policyAnswerPrompt: string;
  readonly port: number;
  readonly host: string;
}

/** Loads `.env` from the repository root when present (Node's built-in loader). */
export function loadDotEnv(): void {
  const path = join(REPO_ROOT, ".env");
  if (existsSync(path)) process.loadEnvFile(path);
}

export function readEnv(env: NodeJS.ProcessEnv = process.env): Env {
  return {
    modelProfile: env.LUMEN_MODEL_PROFILE || "local",
    ollamaBaseUrl: env.OLLAMA_BASE_URL || "http://localhost:11434",
    anthropicApiKey: env.ANTHROPIC_API_KEY || undefined,
    databaseUrl: env.DATABASE_URL || "postgres://lumen:lumen@localhost:5432/lumen",
    configDir: env.LUMEN_CONFIG_DIR || join(REPO_ROOT, "config"),
    promptsDir: env.LUMEN_PROMPTS_DIR || join(REPO_ROOT, "prompts"),
    migrationsDir: join(REPO_ROOT, "infra", "db", "migrations"),
    policyAnswerPrompt: env.LUMEN_POLICY_ANSWER_PROMPT || "policy.answer@2.0.0",
    port: Number(env.PORT ?? 3000),
    host: env.HOST || "0.0.0.0",
  };
}
