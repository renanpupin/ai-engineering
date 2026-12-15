import type { LLMRequest, LLMResponse } from "@lumen/application";
import { z } from "zod";
import type { ChatModelClient } from "./chat-model-client";
import { type FetchFn, postJson } from "./http";

const AnthropicMessageResponse = z.object({
  model: z.string(),
  content: z.array(z.object({ type: z.string(), text: z.string().optional() })),
  usage: z.object({ input_tokens: z.number(), output_tokens: z.number() }),
});

/**
 * Hosted Claude models through the Messages API, called with plain HTTP to keep the adapter
 * small and visible. Structured output relies on the prompt plus validation and repair.
 */
export class AnthropicClient implements ChatModelClient {
  readonly provider = "anthropic";

  constructor(
    private readonly options: {
      apiKey: string;
      timeoutMs: number;
      baseUrl?: string;
      fetch?: FetchFn;
    },
  ) {}

  async complete(model: string, request: LLMRequest): Promise<LLMResponse> {
    const started = performance.now();
    const system = request.messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n\n");
    const json = await postJson(
      this.options.fetch ?? fetch,
      `${(this.options.baseUrl ?? "https://api.anthropic.com").replace(/\/$/, "")}/v1/messages`,
      {
        model,
        max_tokens: request.maxTokens,
        ...(system ? { system } : {}),
        ...(request.temperature === undefined ? {} : { temperature: request.temperature }),
        messages: request.messages
          .filter((m) => m.role !== "system")
          .map((m) => ({ role: m.role, content: m.content })),
      },
      {
        headers: { "x-api-key": this.options.apiKey, "anthropic-version": "2023-06-01" },
        timeoutMs: this.options.timeoutMs,
        target: `anthropic/${model}`,
      },
    );
    const body = AnthropicMessageResponse.parse(json);
    return {
      text: body.content.map((block) => block.text ?? "").join(""),
      provider: this.provider,
      model: body.model,
      usage: { inputTokens: body.usage.input_tokens, outputTokens: body.usage.output_tokens },
      latencyMs: Math.round(performance.now() - started),
    };
  }
}
