// covers: DS-01, DS-02 — datasets are valid and reference sections that exist in the policy
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parsePolicyMarkdown } from "@lumen/application";
import { describe, expect, it } from "vitest";
import { loadJsonl, OutOfScopeCase, PolicyQaCase } from "../src/datasets";

const policy = parsePolicyMarkdown(
  readFileSync(
    join(import.meta.dirname, "..", "..", "data", "policy", "credit-policy-2026.1.md"),
    "utf8",
  ),
);
const sectionIds = new Set(policy.sections.map((s) => s.sectionId));

describe("evaluation datasets", () => {
  it("DS-01 cases are valid, unique and cite existing policy sections", () => {
    const cases = loadJsonl("policy-qa.v1.jsonl", PolicyQaCase);

    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    const unknown = cases.flatMap((c) => c.expected_sections.filter((s) => !sectionIds.has(s)));
    expect(unknown).toEqual([]);
  });

  it("DS-02 cases are valid and unique", () => {
    const cases = loadJsonl("out-of-scope.v1.jsonl", OutOfScopeCase);

    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(cases.some((c) => c.kind === "unrelated")).toBe(true);
  });
});
