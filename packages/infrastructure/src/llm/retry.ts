import { LLMError } from "@lumen/application";

export interface RetryOptions {
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Retries transient LLM errors with exponential backoff and jitter (NFR-R03). */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions): Promise<T> {
  const sleep = options.sleep ?? defaultSleep;
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const retryable = error instanceof LLMError && error.retryable;
      if (!retryable || attempt >= options.maxAttempts) throw error;
      const backoff = options.baseDelayMs * 2 ** (attempt - 1);
      await sleep(backoff + Math.random() * options.baseDelayMs);
    }
  }
}
