import type { LLMRequest, LLMResponse } from "@lumen/application";

/** One vendor API. The router decides which client and model serve a request. */
export interface ChatModelClient {
  readonly provider: string;
  complete(model: string, request: LLMRequest): Promise<LLMResponse>;
}

/** A concrete model, written as `provider/model` in configuration. */
export interface ModelTarget {
  readonly provider: string;
  readonly model: string;
}

export function parseTarget(value: string): ModelTarget {
  const slash = value.indexOf("/");
  if (slash <= 0 || slash === value.length - 1) {
    throw new Error(`Invalid model target "${value}", expected "provider/model".`);
  }
  return { provider: value.slice(0, slash), model: value.slice(slash + 1) };
}

export const targetName = (t: ModelTarget): string => `${t.provider}/${t.model}`;
