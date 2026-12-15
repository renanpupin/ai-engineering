// covers: FR-001 (response shape), ADR-0004 (provider port)
import type { LLMProvider } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { FakeLLMProvider } from "../../src";

describe("FakeLLMProvider", () => {
  it("implements the LLMProvider port with text, model, usage and latency", async () => {
    const provider: LLMProvider = new FakeLLMProvider(
      (req) => `echo: ${req.messages.at(-1)?.content}`,
    );

    const response = await provider.complete({
      tier: "small",
      messages: [{ role: "user", content: "hello" }],
      maxTokens: 50,
    });

    expect(response).toEqual({
      text: "echo: hello",
      provider: "fake",
      model: "fake-small",
      usage: { inputTokens: 2, outputTokens: 3 },
      latencyMs: 0,
    });
  });

  it("records requests for assertions", async () => {
    const provider = new FakeLLMProvider();

    await provider.complete({
      tier: "mid",
      messages: [],
      maxTokens: 10,
      promptRef: "policy.findings@1.0.0",
    });

    expect(provider.requests).toHaveLength(1);
    expect(provider.requests[0]?.promptRef).toBe("policy.findings@1.0.0");
  });
});
