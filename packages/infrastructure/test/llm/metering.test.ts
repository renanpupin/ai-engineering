// covers: FR-003, M-C01 (cost per call)
import { describe, expect, it } from "vitest";
import { MeteredLLMProvider, ModelRouter, parseTarget } from "../../src";
import { okResponse, StubClient } from "../support/stub-client";

const router = (provider: string, model: string) =>
  new ModelRouter(
    { small: [parseTarget(`${provider}/${model}`)] },
    [new StubClient(provider, (m) => okResponse(provider, m))],
    { maxAttempts: 1, baseDelayMs: 0 },
  );
const request = { tier: "small" as const, messages: [], maxTokens: 10 };
const prices = {
  version: "test",
  models: { "anthropic/claude-haiku-5-5": { input_per_mtok: 1, output_per_mtok: 5 } },
};

describe("MeteredLLMProvider", () => {
  it("computes cost from the price table", async () => {
    const metered = new MeteredLLMProvider(router("anthropic", "claude-haiku-5-5"), prices);

    const res = await metered.complete(request);

    // 1000 input × $1/M + 500 output × $5/M
    expect(res.costUsd).toBeCloseTo(0.0035);
  });

  it("records zero and reports models without a price", async () => {
    const missing: string[] = [];
    const metered = new MeteredLLMProvider(router("ollama", "x"), prices, (m) => missing.push(m));

    const res = await metered.complete(request);

    expect(res.costUsd).toBe(0);
    expect(missing).toEqual(["ollama/x"]);
  });
});
