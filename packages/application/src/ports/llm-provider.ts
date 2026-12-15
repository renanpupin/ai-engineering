/**
 * Port to any LLM provider (ADR-0004). Agents ask for a logical tier, never a vendor model.
 * Implemented by adapters in @lumen/infrastructure. Specs: FR-001, FR-003.
 */
export type ModelTier = "small" | "mid" | "reasoning" | "vision";

export interface LLMMessage {
  readonly role: "system" | "user" | "assistant";
  readonly content: string;
}

export interface LLMRequest {
  readonly tier: ModelTier;
  readonly messages: readonly LLMMessage[];
  readonly maxTokens: number;
  readonly temperature?: number;
  /** Prompt name and version, recorded with every call (FR-002). */
  readonly promptRef?: string;
  /** JSON Schema the output must follow. Adapters use native structured output when available. */
  readonly responseFormat?: { readonly name: string; readonly jsonSchema: Record<string, unknown> };
  /** Correlation data for logs and traces. */
  readonly metadata?: { readonly requestId?: string };
}

export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface LLMResponse {
  readonly text: string;
  readonly provider: string;
  readonly model: string;
  readonly usage: TokenUsage;
  readonly latencyMs: number;
  /** Estimated cost in USD, set by the metering layer from the versioned price table. */
  readonly costUsd?: number;
}

export interface LLMProvider {
  complete(request: LLMRequest): Promise<LLMResponse>;
}
