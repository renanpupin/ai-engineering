import type { Validator } from "@lumen/contracts";
import { StructuredOutputError } from "../errors";
import type { LLMProvider, LLMRequest, LLMResponse, TokenUsage } from "../ports/llm-provider";

export interface StructuredResult<T> {
  readonly value: T;
  /** The last response, with usage and cost summed over all attempts. */
  readonly response: LLMResponse;
  readonly attempts: number;
}

/**
 * Calls the model and validates its JSON output against a contract (structured outputs).
 * On invalid output, it retries once with the validation errors, then fails visibly.
 */
export async function completeStructured<T>(
  llm: LLMProvider,
  request: Omit<LLMRequest, "responseFormat">,
  validator: Validator<T>,
  options: { maxRepairs?: number } = {},
): Promise<StructuredResult<T>> {
  const maxAttempts = 1 + (options.maxRepairs ?? 1);
  let messages = [...request.messages];
  let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
  let costUsd = 0;
  let errors: readonly string[] = [];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await llm.complete({
      ...request,
      messages,
      responseFormat: { name: validator.name, jsonSchema: validator.jsonSchema },
    });
    usage = {
      inputTokens: usage.inputTokens + response.usage.inputTokens,
      outputTokens: usage.outputTokens + response.usage.outputTokens,
    };
    costUsd += response.costUsd ?? 0;

    const parsed = parseJson(response.text);
    const result = parsed.ok ? validator.validate(parsed.value) : parsed;
    if (result.ok) {
      return { value: result.value, response: { ...response, usage, costUsd }, attempts: attempt };
    }

    errors = result.errors;
    messages = [
      ...messages,
      { role: "assistant", content: response.text },
      {
        role: "user",
        content: `Your answer was not valid JSON for the required schema. Errors:\n- ${errors.join("\n- ")}\nReturn only the corrected JSON object.`,
      },
    ];
  }

  throw new StructuredOutputError(validator.name, errors);
}

type ParseResult = { ok: true; value: unknown } | { ok: false; errors: readonly string[] };

/** Accepts plain JSON or JSON wrapped in prose or a Markdown code fence. */
export function parseJson(text: string): ParseResult {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end < start) {
    return { ok: false, errors: ["(root): no JSON object found in the output"] };
  }
  try {
    return { ok: true, value: JSON.parse(text.slice(start, end + 1)) };
  } catch (error) {
    return { ok: false, errors: [`(root): invalid JSON (${(error as Error).message})`] };
  }
}
