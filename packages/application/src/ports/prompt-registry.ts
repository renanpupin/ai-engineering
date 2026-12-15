import type { ModelTier } from "./llm-provider";

/** A versioned prompt (FR-002). Stored as YAML in `prompts/`, loaded by `name@version`. */
export interface PromptTemplate {
  readonly name: string;
  readonly version: string;
  readonly tier: ModelTier;
  readonly temperature: number;
  readonly maxTokens: number;
  /** Role, behavior and rules (docs/concepts/02-prompt-and-context/role-and-behavior.md). */
  readonly system: string;
  /** User message template with `{{variable}}` placeholders. */
  readonly user: string;
}

export interface PromptRegistry {
  get(ref: string): Promise<PromptTemplate>;
}
