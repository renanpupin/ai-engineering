import type { LLMProvider, LLMRequest, LLMResponse } from "@lumen/application";

/** Minimal structured logger; Fastify's pino logger satisfies it. */
export interface Logger {
  info(data: object, message: string): void;
  warn(data: object, message: string): void;
  error(data: object, message: string): void;
}

/**
 * Emits one structured log line per LLM call with tier, model, prompt version, tokens, cost and
 * latency (NFR-O02). Message content is not logged (NFR-SEC02); tracing arrives in Phase 7.
 */
export class LoggingLLMProvider implements LLMProvider {
  constructor(
    private readonly inner: LLMProvider,
    private readonly logger: Logger,
  ) {}

  async complete(request: LLMRequest): Promise<LLMResponse> {
    const base = {
      event: "llm_call",
      tier: request.tier,
      promptRef: request.promptRef,
      requestId: request.metadata?.requestId,
    };
    try {
      const response = await this.inner.complete(request);
      this.logger.info(
        {
          ...base,
          provider: response.provider,
          model: response.model,
          inputTokens: response.usage.inputTokens,
          outputTokens: response.usage.outputTokens,
          costUsd: response.costUsd,
          latencyMs: response.latencyMs,
        },
        "llm call succeeded",
      );
      return response;
    } catch (error) {
      this.logger.error(
        { ...base, error: (error as Error).name, reason: (error as Error).message },
        "llm call failed",
      );
      throw error;
    }
  }
}
