// covers: contracts/README.md (versioning, cross-language contracts), ADR-0012
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CONTRACTS, type ContractName, RiskAssessment, serialize, toJsonSchema } from "../src";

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
