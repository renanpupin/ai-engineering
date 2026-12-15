// covers: FR-001, ADR-0004 (adapter)
import { describe, expect, it } from "vitest";
import { AnthropicClient } from "../../src";
import { fakeFetch, jsonResponse } from "../support/fake-fetch";

const request = {
  tier: "mid" as const,
  messages: [
    { role: "system" as const, content: "Rules." },
    { role: "user" as const, content: "Question" },
  ],
  maxTokens: 200,
  temperature: 0.2,
};

describe("AnthropicClient", () => {
  it("sends system separately, with auth and version headers", async () => {
    const { fn, calls } = fakeFetch([
      jsonResponse({
        model: "claude-haiku-5-5",
        content: [{ type: "text", text: "Hello" }],
        usage: { input_tokens: 20, output_tokens: 4 },
      }),
    ]);
    const client = new AnthropicClient({ apiKey: "sk-test", timeoutMs: 1000, fetch: fn });

    const res = await client.complete("claude-haiku-5-5", request);

    expect(calls[0]?.url).toBe("https://api.anthropic.com/v1/messages");
    expect(calls[0]?.headers).toMatchObject({
      "x-api-key": "sk-test",
      "anthropic-version": "2023-06-01",
    });
    expect(calls[0]?.body).toEqual({
      model: "claude-haiku-5-5",
      max_tokens: 200,
      system: "Rules.",
      temperature: 0.2,
      messages: [{ role: "user", content: "Question" }],
    });
    expect(res).toMatchObject({
      text: "Hello",
      provider: "anthropic",
      usage: { inputTokens: 20, outputTokens: 4 },
    });
  });

  it.each([
    [401, "authentication", false],
    [429, "rate_limited", true],
    [529, "unavailable", true],
    [400, "invalid_request", false],
  ] as const)("maps HTTP %i to %s (retryable: %s)", async (status, kind, retryable) => {
    const { fn } = fakeFetch([new Response("{}", { status })]);
    const client = new AnthropicClient({ apiKey: "k", timeoutMs: 1000, fetch: fn });

    await expect(client.complete("m", request)).rejects.toMatchObject({ kind, retryable });
  });
});
