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
}

export interface TokenUsage {
  readonly inputTokens: number;
  readonly outputTokens: number;
}

export interface LLMResponse {
  readonly text: string;
  readonly model: string;
  readonly usage: TokenUsage;
  readonly latencyMs: number;
}

export interface LLMProvider {
  complete(request: LLMRequest): Promise<LLMResponse>;
}
