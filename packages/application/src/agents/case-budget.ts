import { ApplicationError } from "../errors";
import type { LLMProvider, LLMRequest, LLMResponse } from "../ports/llm-provider";

export class CaseBudgetExceededError extends ApplicationError {
  readonly code = "case_budget_exceeded";
}

export interface CaseLimits {
  readonly maxSteps: number;
  readonly maxTokensPerCase: number;
}

/**
 * Per-case limits (AG-01, NFR-C01, SEC-07): a hard cap on workflow steps and on total tokens.
 * `meter` wraps the LLM so every agent's calls are counted against the case.
 */
export class CaseBudget {
  inputTokens = 0;
  outputTokens = 0;
  costUsd = 0;
  steps = 0;

  constructor(private readonly limits: CaseLimits) {}

  get totalTokens(): number {
    return this.inputTokens + this.outputTokens;
  }

  startStep(name: string): void {
    if (this.steps >= this.limits.maxSteps) {
      throw new CaseBudgetExceededError(
        `Step limit of ${this.limits.maxSteps} reached before "${name}".`,
      );
    }
    this.steps++;
  }

  meter(llm: LLMProvider): LLMProvider {
    return {
      complete: async (request: LLMRequest): Promise<LLMResponse> => {
        if (this.totalTokens >= this.limits.maxTokensPerCase) {
          throw new CaseBudgetExceededError(
            `Token budget of ${this.limits.maxTokensPerCase} for the case is exhausted.`,
          );
        }
        const response = await llm.complete(request);
        this.inputTokens += response.usage.inputTokens;
        this.outputTokens += response.usage.outputTokens;
        this.costUsd += response.costUsd ?? 0;
        return response;
      },
    };
  }

  snapshot() {
    return {
      inputTokens: this.inputTokens,
      outputTokens: this.outputTokens,
      costUsd: this.costUsd,
    };
  }
}
