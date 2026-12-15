// covers: ADR-0004, ADR-0013, FR-002, FR-003 — the committed configuration is valid and consistent
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FilePromptRegistry,
  loadModelsConfig,
  loadPricing,
  loadRetrievalConfig,
  routesFor,
} from "../../src";

const root = join(import.meta.dirname, "..", "..", "..", "..");

describe("committed configuration", () => {
  it("config/models.yaml is valid and every profile resolves", async () => {
    const config = await loadModelsConfig(join(root, "config", "models.yaml"));

    for (const profile of Object.keys(config.profiles)) {
      expect(() => routesFor(config, profile)).not.toThrow();
    }
    expect(Object.keys(config.profiles)).toContain("local");
  });

  it("every model in config/models.yaml has a price in config/pricing.yaml", async () => {
    const config = await loadModelsConfig(join(root, "config", "models.yaml"));
    const prices = await loadPricing(join(root, "config", "pricing.yaml"));

    const models = new Set(
      Object.values(config.profiles).flatMap((tiers) => Object.values(tiers).flat()),
    );
    const unpriced = [...models].filter((m) => typeof m === "string" && !(m in prices.models));

    expect(unpriced).toEqual([]);
  });

  it.each(["policy.answer@1.0.0", "policy.answer@2.0.0", "retrieval.rerank@1.0.0"])(
    "prompt %s loads",
    async (ref) => {
      const prompts = new FilePromptRegistry(join(root, "prompts"));

      await expect(prompts.get(ref)).resolves.toMatchObject({ tier: "small" });
    },
  );

  it("config/retrieval.yaml is valid and matches the migration's vector dimension", async () => {
    const { readFile } = await import("node:fs/promises");
    const config = await loadRetrievalConfig(join(root, "config", "retrieval.yaml"));
    const migration = await readFile(
      join(root, "infra", "db", "migrations", "001_policy_chunks.sql"),
      "utf8",
    );

    expect(migration).toContain(`vector(${config.embedding.dimensions})`);
  });
});
