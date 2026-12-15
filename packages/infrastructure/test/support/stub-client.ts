import type { LLMRequest, LLMResponse } from "@lumen/application";
import type { ChatModelClient } from "../../src";

type Behavior = (model: string) => LLMResponse | Error;

/** ChatModelClient double whose behavior per call is scripted. */
export class StubClient implements ChatModelClient {
  readonly calls: string[] = [];

  constructor(
    readonly provider: string,
    private readonly behavior: Behavior,
  ) {}

  async complete(model: string, _request: LLMRequest): Promise<LLMResponse> {
    this.calls.push(model);
    const result = this.behavior(model);
    if (result instanceof Error) throw result;
    return result;
  }
}

export const okResponse = (provider: string, model: string): LLMResponse => ({
  text: "ok",
  provider,
  model,
  usage: { inputTokens: 1000, outputTokens: 500 },
  latencyMs: 5,
});
