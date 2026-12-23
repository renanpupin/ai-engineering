import { z } from "zod";
import { loadYaml } from "./load-yaml";

/** `config/agents.yaml` (ADR-0016). */
export const AgentsConfig = z.object({
  version: z.number().int(),
  limits: z.object({
    max_steps: z.number().int().positive(),
    max_tokens_per_case: z.number().int().positive(),
  }),
  escalation: z.object({
    version: z.string(),
    min_confidence: z.number().min(0).max(1),
    max_auto_amount: z.number().positive(),
  }),
  prompts: z.object({
    plan: z.string(),
    extract: z.string(),
    findings: z.string(),
    synthesize: z.string(),
    review: z.string(),
  }),
  worker: z.object({
    poll_interval_ms: z.number().int().positive(),
    lease_minutes: z.number().int().positive(),
  }),
});
export type AgentsConfig = z.infer<typeof AgentsConfig>;

export const loadAgentsConfig = (path: string) => loadYaml(path, AgentsConfig);

const Server = z.discriminatedUnion("transport", [
  z.object({ transport: z.literal("stdio"), command: z.string(), args: z.array(z.string()) }),
  z.object({ transport: z.literal("http"), url: z.string().url() }),
]);

/** `config/tools.yaml`: MCP servers available to agents. */
export const ToolsConfig = z.object({
  version: z.number().int(),
  timeout_ms: z.number().int().positive(),
  servers: z.record(z.string(), Server),
});
export type ToolsConfig = z.infer<typeof ToolsConfig>;

export const loadToolsConfig = (path: string) => loadYaml(path, ToolsConfig);
