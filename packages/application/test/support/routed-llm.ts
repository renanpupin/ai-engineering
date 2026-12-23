import type { LLMProvider, LLMRequest, LLMResponse } from "../../src";

type Route = (request: LLMRequest, call: number) => string;

/** LLM double that answers by prompt name (e.g. "document.extract"), counting calls per route. */
export class RoutedLLM implements LLMProvider {
  readonly requests: LLMRequest[] = [];
  private readonly calls = new Map<string, number>();

  constructor(private readonly routes: Record<string, Route>) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    this.requests.push(request);
    const name = request.promptRef?.split("@")[0] ?? "";
    const call = (this.calls.get(name) ?? 0) + 1;
    this.calls.set(name, call);
    const route = this.routes[name];
    if (!route) throw new Error(`No route for prompt ${name}`);
    return {
      text: route(request, call),
      provider: "routed",
      model: "routed-model",
      usage: { inputTokens: 100, outputTokens: 20 },
      latencyMs: 1,
      costUsd: 0.0001,
    };
  }

  callsTo(name: string): number {
    return this.calls.get(name) ?? 0;
  }
}
