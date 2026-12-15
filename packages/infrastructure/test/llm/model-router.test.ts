// covers: ADR-0004 (tier routing and fallback), NFR-R03
import { AllModelsFailedError, LLMError } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { ModelRouter, parseTarget } from "../../src";
import { okResponse, StubClient } from "../support/stub-client";

const retry = { maxAttempts: 2, baseDelayMs: 0, sleep: async () => {} };
const request = { tier: "small" as const, messages: [], maxTokens: 10 };

describe("ModelRouter", () => {
  it("serves the request with the first model of the tier", async () => {
    const ollama = new StubClient("ollama", (m) => okResponse("ollama", m));
    const router = new ModelRouter({ small: [parseTarget("ollama/llama3.2:3b")] }, [ollama], retry);

    const res = await router.complete(request);

    expect(res.model).toBe("llama3.2:3b");
  });

  it("falls back to the next model when one fails", async () => {
    const ollama = new StubClient("ollama", (m) =>
      m === "big"
        ? new LLMError("invalid_request", "not pulled", `ollama/${m}`)
        : okResponse("ollama", m),
    );
    const router = new ModelRouter(
      { small: [parseTarget("ollama/big"), parseTarget("ollama/small")] },
      [ollama],
      retry,
    );

    const res = await router.complete(request);

    expect(res.model).toBe("small");
    expect(ollama.calls).toEqual(["big", "small"]);
  });

  it("skips providers that are not configured", async () => {
    const ollama = new StubClient("ollama", (m) => okResponse("ollama", m));
    const router = new ModelRouter(
      { small: [parseTarget("anthropic/claude-haiku-5-5"), parseTarget("ollama/llama3.2:3b")] },
      [ollama],
      retry,
    );

    await expect(router.complete(request)).resolves.toMatchObject({ provider: "ollama" });
  });

  it("reports every failure when the whole chain fails", async () => {
    const ollama = new StubClient(
      "ollama",
      (m) => new LLMError("unavailable", "down", `ollama/${m}`),
    );
    const router = new ModelRouter(
      { small: [parseTarget("ollama/a"), parseTarget("ollama/b")] },
      [ollama],
      retry,
    );

    const error = await router.complete(request).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(AllModelsFailedError);
    expect((error as AllModelsFailedError).failures).toHaveLength(2);
    expect(ollama.calls).toEqual(["a", "a", "b", "b"]); // retried, then fell back
  });

  it("fails for a tier with no models configured", async () => {
    const router = new ModelRouter({}, [], retry);

    await expect(router.complete({ ...request, tier: "reasoning" })).rejects.toBeInstanceOf(
      AllModelsFailedError,
    );
  });
});
