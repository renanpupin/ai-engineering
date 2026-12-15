// covers: contracts/agent-io.md (structured outputs), M-Q08
import { validatorFor } from "@lumen/contracts";
import { describe, expect, it } from "vitest";
import { completeStructured, parseJson, StructuredOutputError } from "../../src";
import { ScriptedLLM } from "../support/scripted-llm";

const validator = validatorFor("policy-answer-draft");
const request = {
  tier: "small" as const,
  messages: [{ role: "user" as const, content: "Q" }],
  maxTokens: 100,
};

describe("completeStructured", () => {
  it("returns the validated value on the first attempt", async () => {
    const llm = new ScriptedLLM(['{"answer":"Yes.","covered":true,"cited_sections":["4.2"]}']);

    const result = await completeStructured(llm, request, validator);

    expect(result.value).toEqual({ answer: "Yes.", covered: true, cited_sections: ["4.2"] });
    expect(result.attempts).toBe(1);
  });

  it("sends the JSON Schema so adapters can use native structured output", async () => {
    const llm = new ScriptedLLM(['{"answer":"Yes.","covered":true,"cited_sections":["4.2"]}']);

    await completeStructured(llm, request, validator);

    expect(llm.requests[0]?.responseFormat?.name).toBe("policy-answer-draft");
  });

  it("repairs invalid output once, sending the validation errors back", async () => {
    const llm = new ScriptedLLM([
      '{"answer":""}',
      '{"answer":"Fixed.","covered":false,"cited_sections":[]}',
    ]);

    const result = await completeStructured(llm, request, validator);

    expect(result.value).toEqual({ answer: "Fixed.", covered: false, cited_sections: [] });
    expect(result.attempts).toBe(2);
    expect(llm.requests[1]?.messages.at(-1)?.content).toMatch(/covered/);
  });

  it("sums usage and cost over attempts", async () => {
    const llm = new ScriptedLLM([
      "not json",
      '{"answer":"Ok.","covered":false,"cited_sections":[]}',
    ]);

    const { response } = await completeStructured(llm, request, validator);

    expect(response.usage).toEqual({ inputTokens: 20, outputTokens: 10 });
    expect(response.costUsd).toBeCloseTo(0.002);
  });

  it("fails visibly when the repair also fails", async () => {
    const llm = new ScriptedLLM(["nope", "still nope"]);

    await expect(completeStructured(llm, request, validator)).rejects.toBeInstanceOf(
      StructuredOutputError,
    );
  });
});

describe("parseJson", () => {
  it("extracts JSON from a Markdown code fence", () => {
    expect(parseJson('```json\n{"a":1}\n```')).toEqual({ ok: true, value: { a: 1 } });
  });

  it("reports when there is no JSON object", () => {
    expect(parseJson("hello").ok).toBe(false);
  });
});
