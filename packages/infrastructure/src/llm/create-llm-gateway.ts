import type { LLMProvider } from "@lumen/application";
import { type ModelsConfig, routesFor } from "../config/models-config";
import { AnthropicClient } from "./anthropic-client";
import type { ChatModelClient } from "./chat-model-client";
import type { FetchFn } from "./http";
import { type Logger, LoggingLLMProvider } from "./logging";
import { MeteredLLMProvider, type PriceTable } from "./metering";
import { ModelRouter } from "./model-router";
import { OllamaClient } from "./ollama-client";
import { TokenBudgetGuard } from "./token-budget";

export interface LLMGatewayOptions {
  readonly config: ModelsConfig;
  readonly prices: PriceTable;
  readonly profile: string;
  readonly logger: Logger;
  readonly ollamaBaseUrl?: string;
  readonly anthropicApiKey?: string;
  readonly fetch?: FetchFn;
}

/**
 * Composes the LLM gateway (docs/architecture/02-containers.md):
 * budget guard → logging → metering → tier router → provider clients (with retry and timeout).
 */
export function createLLMGateway(options: LLMGatewayOptions): LLMProvider {
  const { config } = options;
  const clients: ChatModelClient[] = [];
  const fetchOpt = options.fetch ? { fetch: options.fetch } : {};

  if (options.ollamaBaseUrl) {
    clients.push(
      new OllamaClient({
        baseUrl: options.ollamaBaseUrl,
        timeoutMs: config.timeout_ms,
        ...fetchOpt,
      }),
    );
  }
  if (options.anthropicApiKey) {
    clients.push(
      new AnthropicClient({
        apiKey: options.anthropicApiKey,
        timeoutMs: config.timeout_ms,
        ...fetchOpt,
      }),
    );
  }

  const router = new ModelRouter(routesFor(config, options.profile), clients, {
    maxAttempts: config.retry.max_attempts,
    baseDelayMs: config.retry.base_delay_ms,
  });
  const metered = new MeteredLLMProvider(router, options.prices, (model) =>
    options.logger.warn(
      { event: "price_missing", model },
      "no price for model; cost recorded as 0",
    ),
  );
  const logged = new LoggingLLMProvider(metered, options.logger);
  return new TokenBudgetGuard(logged, config.budget.max_tokens_per_request);
}
