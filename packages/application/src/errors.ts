/** Base class for failures that use cases and adapters report to callers. */
export abstract class ApplicationError extends Error {
  abstract readonly code: string;

  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export type LLMErrorKind =
  | "timeout"
  | "rate_limited"
  | "unavailable"
  | "invalid_request"
  | "authentication";

const RETRYABLE: ReadonlySet<LLMErrorKind> = new Set(["timeout", "rate_limited", "unavailable"]);

/** A provider call failed. Adapters translate vendor errors into these kinds. */
export class LLMError extends ApplicationError {
  readonly code = "llm_error";

  constructor(
    readonly kind: LLMErrorKind,
    message: string,
    readonly target?: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }

  /** Transient failures are retried; the others are not (NFR-R03). */
  get retryable(): boolean {
    return RETRYABLE.has(this.kind);
  }
}

/** Every model in a tier's fallback chain failed. */
export class AllModelsFailedError extends ApplicationError {
  readonly code = "all_models_failed";

  constructor(
    readonly tier: string,
    readonly failures: readonly LLMError[],
  ) {
    super(
      `All models for tier "${tier}" failed: ${failures.map((f) => `${f.target ?? "?"} (${f.kind})`).join(", ")}`,
    );
  }
}

/** The request would exceed its token budget, so it was never sent (FR-003, NFR-C03). */
export class BudgetExceededError extends ApplicationError {
  readonly code = "budget_exceeded";

  constructor(
    readonly estimatedTokens: number,
    readonly budgetTokens: number,
  ) {
    super(`Estimated ${estimatedTokens} tokens exceeds the budget of ${budgetTokens}.`);
  }
}

/** The model did not return output matching the expected schema, even after a repair attempt. */
export class StructuredOutputError extends ApplicationError {
  readonly code = "structured_output_invalid";

  constructor(
    readonly schemaName: string,
    readonly errors: readonly string[],
  ) {
    super(`Model output does not match "${schemaName}": ${errors.join("; ")}`);
  }
}

export class PromptNotFoundError extends ApplicationError {
  readonly code = "prompt_not_found";
}

export class PromptRenderError extends ApplicationError {
  readonly code = "prompt_render_failed";
}
