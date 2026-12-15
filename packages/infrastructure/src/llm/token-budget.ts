import {
  BudgetExceededError,
  estimateTokens,
  type LLMProvider,
  type LLMRequest,
} from "@lumen/application";

/**
 * Refuses a request before it is sent when input plus maximum output would exceed the budget
 * (FR-003, NFR-C03). Decorator around any LLMProvider.
 */
export class TokenBudgetGuard implements LLMProvider {
  constructor(
    private readonly inner: LLMProvider,
    private readonly maxTokensPerRequest: number,
  ) {}

  complete(request: LLMRequest) {
    const input = estimateTokens(request.messages.map((m) => m.content).join("\n"));
    const estimated = input + request.maxTokens;
    if (estimated > this.maxTokensPerRequest) {
      return Promise.reject(new BudgetExceededError(estimated, this.maxTokensPerRequest));
    }
    return this.inner.complete(request);
  }
}
