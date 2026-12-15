import type { LLMProvider, LLMRequest, LLMResponse } from "@lumen/application";

type Responder = (request: LLMRequest) => string;

/**
 * Deterministic LLMProvider for tests and local runs without API keys.
 * Records every request so tests can assert on what agents sent.
 */
export class FakeLLMProvider implements LLMProvider {
  readonly requests: LLMRequest[] = [];

  constructor(private readonly respond: Responder = () => "ok") {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    this.requests.push(request);
    const text = this.respond(request);
    return {
      text,
      provider: "fake",
      model: `fake-${request.tier}`,
      usage: {
        inputTokens: estimateTokens(request.messages.map((m) => m.content).join(" ")),
        outputTokens: estimateTokens(text),
      },
      latencyMs: 0,
    };
  }
}

/** Rough estimate (~4 characters per token). Real adapters use provider-reported usage. */
function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}
