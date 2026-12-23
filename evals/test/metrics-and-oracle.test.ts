// covers: M-Q01, M-Q02, M-Q05, M-Q06, M-Q09 definitions; evals.md regression policy; DS-04 labels
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateGates } from "../src/baseline";
import { DATASETS_DIR } from "../src/datasets";
import { judgeCases } from "../src/generate/judge-calibration";
import { expectedOutcome, type Financials } from "../src/generate/policy-oracle";
import { generateCases } from "../src/generate/synthetic-cases";
import { accuracy, cohenKappa, precision } from "../src/metrics/classification";
import { compareField } from "../src/metrics/extraction";

describe("classification metrics", () => {
  it("computes accuracy, precision and Cohen's kappa", () => {
    const predicted = ["good", "good", "bad", "bad"];
    const labels = ["good", "bad", "bad", "bad"];

    expect(accuracy(predicted, labels)).toBe(0.75);
    expect(precision(predicted, labels, "bad")).toBe(1);
    expect(cohenKappa(predicted, labels)).toBeCloseTo(0.5);
    expect(cohenKappa(["good", "good"], ["good", "bad"])).toBe(0); // always "good" = chance level
  });
});

describe("extraction metrics", () => {
  const field = (value: number | null, status: "ok" | "missing" | "low_confidence") => ({
    name: "cash",
    value,
    unit: null,
    period: null,
    confidence: 0.9,
    status,
    source: {
      type: "document" as const,
      policy_version: null,
      section_id: null,
      document_id: null,
      page: null,
    },
  });

  it("counts a value within 1 % as correct", () => {
    expect(compareField(field(100_500, "ok"), 100_000)).toMatchObject({
      correct: true,
      hallucinated: false,
    });
  });

  it("counts a wrong value accepted as reliable as hallucinated", () => {
    expect(compareField(field(150_000, "ok"), 100_000)).toMatchObject({
      correct: false,
      hallucinated: true,
    });
  });

  it("does not count a downgraded or missing value as hallucinated", () => {
    expect(compareField(field(150_000, "low_confidence"), 100_000).hallucinated).toBe(false);
    expect(compareField(field(null, "missing"), null).correct).toBe(true);
  });
});

describe("regression gates", () => {
  const specs = [{ key: "acc", label: "acc", direction: "higher" as const, target: 0.8 }];

  it("fails below target, fails a regression beyond 2 pp, passes otherwise", () => {
    expect(evaluateGates(specs, { acc: 0.79 }, null)[0]?.passed).toBe(false);
    expect(evaluateGates(specs, { acc: 0.85 }, { acc: 0.9 })[0]).toMatchObject({
      meetsTarget: true,
      regressed: true,
      passed: false,
    });
    expect(evaluateGates(specs, { acc: 0.89 }, { acc: 0.9 })[0]?.passed).toBe(true);
  });
});

describe("policy oracle", () => {
  const base: Financials = {
    annual_revenue: 2_000_000,
    ebitda: 300_000,
    total_debt: 600_000,
    cash: 200_000,
    monthly_operating_expenses: 140_000,
    monthly_debt_service: 15_000,
    years_in_business: 8,
    top_customer_share: 0.2,
  };
  const outcome = (f: Partial<Financials>, amount = 100_000, sector = "Printing") =>
    expectedOutcome({ financials: { ...base, ...f }, requested_amount: amount, sector });

  it.each([
    [{}, 100_000, "Printing", "approve"],
    [{ monthly_debt_service: 21_000 }, 100_000, "Printing", "refer"], // DSCR 1.19 (4.2)
    [{ monthly_debt_service: 25_000 }, 100_000, "Printing", "reject"], // DSCR 1.0 (4.2)
    [{ total_debt: 1_200_000 }, 100_000, "Printing", "refer"], // leverage 4.0 (4.3)
    [{ total_debt: 1_500_000 }, 100_000, "Printing", "reject"], // leverage 5.0 (4.3)
    [{ top_customer_share: null }, 100_000, "Printing", "refer"], // missing data (4.5)
    [{}, 550_000, "Printing", "refer"], // out of scope (1), still under 30 % of revenue
    [{}, 650_000 / 1.4, "Printing", "approve"],
    [{ annual_revenue: 300_000, ebitda: 300_000 }, 100_000, "Printing", "reject"], // amount > 30 % (6.1)
    [{}, 100_000, "Cryptocurrency exchange", "reject"], // excluded sector (3.2)
  ])("%j, amount %d, %s → %s", (f, amount, sector, expected) => {
    expect(outcome(f, amount, sector).outcome).toBe(expected);
  });
});

describe("generated datasets", () => {
  it("are reproducible from the seed (committed files are up to date: pnpm eval:generate)", () => {
    const cases = generateCases(2026);
    const read = (file: string) =>
      readFileSync(join(DATASETS_DIR, file), "utf8").trim().split("\n");

    expect(read("cases.v1.jsonl").map((l) => JSON.parse(l).expected_outcome)).toEqual(
      cases.map((c) => c.expected.outcome),
    );
    expect(read("judge-calibration.v1.jsonl")).toHaveLength(judgeCases(cases).length);
  });

  it("DS-04 is balanced across outcomes and every profile gets its intended outcome", () => {
    const cases = generateCases(2026);

    for (const outcome of ["approve", "refer", "reject"]) {
      expect(cases.filter((c) => c.expected.outcome === outcome)).toHaveLength(8);
    }
    expect(cases.every((c) => c.profile.startsWith(c.expected.outcome))).toBe(true);
  });
});
