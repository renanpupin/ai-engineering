// covers: FR-031, M-Q06 (no invented values), AG-02
import { describe, expect, it } from "vitest";
import { DocumentAgent, quoteContainsValue } from "../../src";
import { agentPrompts, bakery, groundedExtraction } from "../support/case-fixture";
import { RoutedLLM } from "../support/routed-llm";

const agentWith = (draft: unknown) =>
  new DocumentAgent({
    llm: new RoutedLLM({ "document.extract": () => JSON.stringify(draft) }),
    prompts: agentPrompts,
    promptRef: "document.extract@1.0.0",
  });

describe("DocumentAgent", () => {
  it("accepts values whose quote is in the documents and contains the value", async () => {
    const result = await agentWith(groundedExtraction).run(bakery);

    expect(result.fields.every((f) => f.status === "ok")).toBe(true);
    expect(result.fields.find((f) => f.name === "ebitda")?.source.document_id).toBe("doc-2");
  });

  it("downgrades values whose quote is not in any document (invented)", async () => {
    const invented = {
      fields: groundedExtraction.fields.map((f) =>
        f.name === "cash" ? { ...f, value: 999000, source_quote: "Cash: EUR 999,000" } : f,
      ),
    };

    const cash = (await agentWith(invented).run(bakery)).fields.find((f) => f.name === "cash");

    expect(cash).toMatchObject({ status: "low_confidence", value: 999000 });
    expect(cash?.confidence).toBeLessThanOrEqual(0.3);
  });

  it("marks absent values as missing", async () => {
    const absent = {
      fields: groundedExtraction.fields.map((f) =>
        f.name === "cash" ? { ...f, value: null, source_quote: null, confidence: 0 } : f,
      ),
    };

    const cash = (await agentWith(absent).run(bakery)).fields.find((f) => f.name === "cash");

    expect(cash).toMatchObject({ status: "missing", value: null });
  });

  it("asks the model to repair a draft that skips a field", async () => {
    const llm = new RoutedLLM({
      "document.extract": (_r, call) =>
        JSON.stringify(
          call === 1 ? { fields: groundedExtraction.fields.slice(1) } : groundedExtraction,
        ),
    });
    const agent = new DocumentAgent({
      llm,
      prompts: agentPrompts,
      promptRef: "document.extract@1.0.0",
    });

    await agent.run(bakery);

    expect(llm.callsTo("document.extract")).toBe(2);
  });
});

describe("quoteContainsValue", () => {
  it.each([
    ["Revenue: EUR 2,400,000", 2400000, true],
    ["represents 22% of revenue", 0.22, true],
    ["10 years in business", 10, true],
    ["Revenue: EUR 2,400,000", 3100000, false],
  ])("%s contains %d → %s", (quote, value, expected) => {
    expect(quoteContainsValue(quote, value)).toBe(expected);
  });
});
