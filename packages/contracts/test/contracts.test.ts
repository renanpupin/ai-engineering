// covers: contracts/README.md (versioning, cross-language contracts), ADR-0012
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CONTRACTS,
  type ContractName,
  RiskAssessment,
  serialize,
  toJsonSchema,
  validatorFor,
} from "../src";

const root = join(import.meta.dirname, "..");
const read = (path: string) => readFileSync(join(root, path), "utf8");

describe("generated JSON Schemas", () => {
  it.each(Object.keys(CONTRACTS) as ContractName[])(
    "schemas/%s.json is up to date (run `pnpm contracts:generate`)",
    (name) => {
      expect(read(`schemas/${name}.json`)).toBe(serialize(toJsonSchema(name)));
    },
  );
});

describe("RiskAssessment contract (shared with Python)", () => {
  it("accepts the valid fixture", () => {
    expect(
      RiskAssessment.safeParse(JSON.parse(read("fixtures/risk-assessment.valid.json"))).success,
    ).toBe(true);
  });

  it("rejects the invalid fixture", () => {
    expect(
      RiskAssessment.safeParse(JSON.parse(read("fixtures/risk-assessment.invalid.json"))).success,
    ).toBe(false);
  });
});

describe("validatorFor", () => {
  const validator = validatorFor("policy-answer-draft");

  it("returns the typed value for valid input", () => {
    const draft = { answer: "Minimum DSCR is 1.25.", covered: true, cited_sections: ["4.2"] };

    expect(validator.validate(draft)).toEqual({ ok: true, value: draft });
  });

  it("returns readable errors with field paths for invalid input", () => {
    const result = validator.validate({ answer: "", covered: "yes" });

    expect(result.ok).toBe(false);
    expect(!result.ok && result.errors.join("\n")).toMatch(/answer: .*covered: /s);
  });

  it("exposes the JSON Schema for providers' structured output", () => {
    expect(validator.jsonSchema).toMatchObject({
      type: "object",
      required: ["answer", "covered", "cited_sections"],
    });
  });
});

describe("PolicyAnswer contract", () => {
  const validator = validatorFor("policy-answer");

  it("rejects a covered answer without citations", () => {
    const result = validator.validate({
      answer: "Yes.",
      covered: true,
      policy_version: "2026.1",
      citations: [],
    });

    expect(result.ok).toBe(false);
  });

  it("accepts an abstention without citations", () => {
    const abstention = {
      answer: "Not covered.",
      covered: false,
      policy_version: "2026.1",
      citations: [],
    };

    expect(validator.validate(abstention).ok).toBe(true);
  });
});
