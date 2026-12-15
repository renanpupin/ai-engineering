// covers: FR-001, ADR-0004 (adapter), ADR-0013 (local-first)
import { LLMError } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { OllamaClient } from "../../src";
import { fakeFetch, jsonResponse } from "../support/fake-fetch";

const request = {
  tier: "small" as const,
  messages: [
    { role: "system" as const, content: "Be brief." },
    { role: "user" as const, content: "Hi" },
  ],
  maxTokens: 64,
  temperature: 0,
  responseFormat: { name: "x", jsonSchema: { type: "object" } },
};

describe("OllamaClient", () => {
  it("calls /api/chat with messages, JSON Schema format and options", async () => {
    const { fn, calls } = fakeFetch([
      jsonResponse({
        model: "llama3.2:3b",
        message: { content: "{}" },
        prompt_eval_count: 12,
        eval_count: 3,
      }),
    ]);
    const client = new OllamaClient({
      baseUrl: "http://ollama:11434/",
      timeoutMs: 1000,
      fetch: fn,
    });

    const res = await client.complete("llama3.2:3b", request);

    expect(calls[0]?.url).toBe("http://ollama:11434/api/chat");
    expect(calls[0]?.body).toMatchObject({
      model: "llama3.2:3b",
      stream: false,
      format: { type: "object" },
      options: { num_predict: 64, temperature: 0 },
    });
    expect(res).toMatchObject({
      text: "{}",
      provider: "ollama",
      model: "llama3.2:3b",
      usage: { inputTokens: 12, outputTokens: 3 },
    });
  });

  it("maps a missing model (404) to a non-retryable error", async () => {
    const { fn } = fakeFetch([new Response("model not found", { status: 404 })]);
    const client = new OllamaClient({ baseUrl: "http://ollama:11434", timeoutMs: 1000, fetch: fn });

    const error = await client.complete("missing", request).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LLMError);
    expect(error).toMatchObject({
      kind: "invalid_request",
      retryable: false,
      target: "ollama/missing",
    });
  });

  it("maps a refused connection to a retryable unavailable error", async () => {
    const { fn } = fakeFetch([new TypeError("fetch failed")]);
    const client = new OllamaClient({ baseUrl: "http://ollama:11434", timeoutMs: 1000, fetch: fn });

    await expect(client.complete("llama3.2:3b", request)).rejects.toMatchObject({
      kind: "unavailable",
      retryable: true,
    });
  });

  it("maps an aborted request to a timeout", async () => {
    const timeout = Object.assign(new Error("aborted"), { name: "TimeoutError" });
    const { fn } = fakeFetch([timeout]);
    const client = new OllamaClient({ baseUrl: "http://ollama:11434", timeoutMs: 5, fetch: fn });

    await expect(client.complete("llama3.2:3b", request)).rejects.toMatchObject({
      kind: "timeout",
    });
  });
});
