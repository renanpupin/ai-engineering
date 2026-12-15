import {
  AllModelsFailedError,
  LLMError,
  type LLMProvider,
  type LLMRequest,
  type LLMResponse,
  type ModelTier,
} from "@lumen/application";
import { type ChatModelClient, type ModelTarget, targetName } from "./chat-model-client";
import { type RetryOptions, withRetry } from "./retry";

export type TierRoutes = Readonly<Partial<Record<ModelTier, readonly ModelTarget[]>>>;

/**
 * Implements the LLMProvider port by mapping a logical tier to an ordered chain of models
 * (ADR-0004, Strategy + fallback). Each model is retried on transient errors; then the next
 * model in the chain is tried. Providers without a configured client are skipped.
 */
export class ModelRouter implements LLMProvider {
  private readonly clients: ReadonlyMap<string, ChatModelClient>;

  constructor(
    private readonly routes: TierRoutes,
    clients: readonly ChatModelClient[],
    private readonly retry: RetryOptions,
  ) {
    this.clients = new Map(clients.map((c) => [c.provider, c]));
  }

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const failures: LLMError[] = [];

    for (const target of this.routes[request.tier] ?? []) {
      const client = this.clients.get(target.provider);
      if (!client) {
        failures.push(new LLMError("unavailable", "Provider not configured", targetName(target)));
        continue;
      }
      try {
        return await withRetry(() => client.complete(target.model, request), this.retry);
      } catch (error) {
        if (!(error instanceof LLMError)) throw error;
        failures.push(error);
      }
    }

    throw new AllModelsFailedError(request.tier, failures);
  }
}
