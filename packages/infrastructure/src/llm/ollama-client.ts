import type { LLMRequest, LLMResponse } from "@lumen/application";
import { z } from "zod";
import type { ChatModelClient } from "./chat-model-client";
import { type FetchFn, postJson } from "./http";

const OllamaChatResponse = z.object({
  model: z.string(),
  message: z.object({ content: z.string() }),
  prompt_eval_count: z.number().optional(),
  eval_count: z.number().optional(),
});

/** Local models through Ollama's chat API. Free to run, no API key (ADR-0013). */
export class OllamaClient implements ChatModelClient {
  readonly provider = "ollama";

  constructor(private readonly options: { baseUrl: string; timeoutMs: number; fetch?: FetchFn }) {}

  async complete(model: string, request: LLMRequest): Promise<LLMResponse> {
    const started = performance.now();
    const json = await postJson(
      this.options.fetch ?? fetch,
      `${this.options.baseUrl.replace(/\/$/, "")}/api/chat`,
      {
        model,
        stream: false,
        messages: request.messages,
        // Native structured output: Ollama constrains decoding to the JSON Schema.
        ...(request.responseFormat ? { format: request.responseFormat.jsonSchema } : {}),
        options: {
          num_predict: request.maxTokens,
          ...(request.temperature === undefined ? {} : { temperature: request.temperature }),
        },
      },
      { timeoutMs: this.options.timeoutMs, target: `ollama/${model}` },
    );
    const body = OllamaChatResponse.parse(json);
    return {
      text: body.message.content,
      provider: this.provider,
      model: body.model,
      usage: { inputTokens: body.prompt_eval_count ?? 0, outputTokens: body.eval_count ?? 0 },
      latencyMs: Math.round(performance.now() - started),
    };
  }
}
