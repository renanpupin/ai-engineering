// covers: ADR-0004, ADR-0013, FR-002, FR-003 — the committed configuration is valid and consistent
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FilePromptRegistry,
  loadAgentsConfig,
  loadModelsConfig,
  loadPricing,
  loadRetrievalConfig,
  loadToolsConfig,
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

  it("config/agents.yaml and config/tools.yaml are valid and reference existing prompts", async () => {
    const agents = await loadAgentsConfig(join(root, "config", "agents.yaml"));
    const tools = await loadToolsConfig(join(root, "config", "tools.yaml"));
    const prompts = new FilePromptRegistry(join(root, "prompts"));

    expect(Object.keys(tools.servers)).toContain("lumen-risk");
    for (const ref of Object.values(agents.prompts)) {
      await expect(prompts.get(ref)).resolves.toBeDefined();
    }
  });

  it.each([
    ["agents.plan@1.0.0", ["available_agents", "application_summary"]],
    ["document.extract@1.0.0", ["required_fields", "documents"]],
    ["policy.findings@1.0.0", ["application_profile", "policy_version", "policy_context"]],
    [
      "decision.synthesize@1.0.0",
      [
        "application_summary",
        "extraction_summary",
        "risk_summary",
        "policy_version",
        "policy_findings",
      ],
    ],
    ["review.judge@1.0.0", ["recommendation", "evidence"]],
  ])("prompt %s uses exactly the variables its agent provides", async (ref, variables) => {
    const template = await new FilePromptRegistry(join(root, "prompts")).get(ref);
    const used = [...`${template.system}\n${template.user}`.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map(
      (m) => m[1],
    );

    expect(new Set(used)).toEqual(new Set(variables));
  });
});
