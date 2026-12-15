import { z } from "zod";
import { type ModelTarget, parseTarget } from "../llm/chat-model-client";
import type { TierRoutes } from "../llm/model-router";
import { loadYaml } from "./load-yaml";

const Target = z.string().regex(/^[^/]+\/.+$/, 'expected "provider/model"');
const Tiers = z
  .object({
    small: z.array(Target).min(1),
    mid: z.array(Target).min(1),
    reasoning: z.array(Target).min(1).optional(),
    vision: z.array(Target).min(1).optional(),
  })
  .strict();

/** `config/models.yaml`: which models serve each tier, per profile (ADR-0004, ADR-0013). */
export const ModelsConfig = z.object({
  version: z.number().int(),
  timeout_ms: z.number().int().positive(),
  retry: z.object({
    max_attempts: z.number().int().min(1).max(5),
    base_delay_ms: z.number().int().min(0),
  }),
  budget: z.object({ max_tokens_per_request: z.number().int().positive() }),
  profiles: z.record(z.string(), Tiers),
});
export type ModelsConfig = z.infer<typeof ModelsConfig>;

export const loadModelsConfig = (path: string) => loadYaml(path, ModelsConfig);

export function routesFor(config: ModelsConfig, profile: string): TierRoutes {
  const tiers = config.profiles[profile];
  if (!tiers) {
    throw new Error(
      `Unknown model profile "${profile}". Available: ${Object.keys(config.profiles).join(", ")}`,
    );
  }
  const routes: Record<string, ModelTarget[]> = {};
  for (const [tier, targets] of Object.entries(tiers)) {
    if (targets) routes[tier] = targets.map(parseTarget);
  }
  return routes;
}
