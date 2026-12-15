import type { LLMProvider, LLMRequest, LLMResponse } from "../../src";

/** Test double that returns scripted outputs in order and records requests. */
export class ScriptedLLM implements LLMProvider {
  readonly requests: LLMRequest[] = [];
  private index = 0;

  constructor(private readonly outputs: readonly string[]) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    this.requests.push(request);
    const text = this.outputs[Math.min(this.index++, this.outputs.length - 1)] ?? "";
    return {
      text,
      provider: "scripted",
      model: "scripted-model",
      usage: { inputTokens: 10, outputTokens: 5 },
      latencyMs: 7,
      costUsd: 0.001,
    };
  }
}
