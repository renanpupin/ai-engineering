import type { LLMProvider, LLMRequest, LLMResponse, TokenUsage } from "@lumen/application";

export interface ModelPrice {
  /** USD per million input tokens. */
  readonly input_per_mtok: number;
  /** USD per million output tokens. */
  readonly output_per_mtok: number;
}

export interface PriceTable {
  readonly version: string;
  readonly models: Readonly<Record<string, ModelPrice>>;
}

export function costUsd(price: ModelPrice, usage: TokenUsage): number {
  return (
    (usage.inputTokens * price.input_per_mtok + usage.outputTokens * price.output_per_mtok) / 1e6
  );
}

/** Adds the estimated cost of each call from a versioned price table (FR-003, M-C01). */
export class MeteredLLMProvider implements LLMProvider {
  constructor(
    private readonly inner: LLMProvider,
    private readonly prices: PriceTable,
    private readonly onUnknownPrice: (model: string) => void = () => {},
  ) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const response = await this.inner.complete(request);
    const key = `${response.provider}/${response.model}`;
    const price = this.prices.models[key];
    if (!price) this.onUnknownPrice(key);
    return { ...response, costUsd: price ? costUsd(price, response.usage) : 0 };
  }
}
