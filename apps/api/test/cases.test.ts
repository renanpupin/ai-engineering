// covers: FR-030, FR-033, NFR-R04, contracts/api.md (/v1/cases), ADR-0016
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { LLMRequest } from "@lumen/application";
import { FakeLLMProvider } from "@lumen/infrastructure";
import { afterEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import type { Services } from "../src/container";
import { REPO_ROOT } from "../src/env";
import { testServices } from "./support/test-services";

const bakery = JSON.parse(
  readFileSync(join(REPO_ROOT, "data", "applications", "strong-bakery.json"), "utf8"),
);

const quote = (name: string, value: number, q: string) => ({
  name,
  value,
  unit: "EUR",
  period: "FY2025",
  confidence: 0.95,
  source_quote: q,
});
const scores = [
  "groundedness",
  "citation_validity",
  "policy_compliance",
  "completeness",
  "risk_consistency",
].map((criterion) => ({ criterion, score: 0.9, issues: [] }));

/** Fake model that answers each agent prompt like a well-behaved model would. */
const agentModel = () =>
  new FakeLLMProvider((request: LLMRequest) => {
    const name = request.promptRef?.split("@")[0];
    switch (name) {
      case "agents.plan":
        return JSON.stringify({
          steps: [
            { id: "s1", agent: "document", task: "extract", depends_on: [] },
            { id: "s2", agent: "policy", task: "rules", depends_on: ["s1"] },
            { id: "s3", agent: "risk", task: "score", depends_on: ["s1"] },
            { id: "s4", agent: "reviewer", task: "review", depends_on: ["s2", "s3"] },
          ],
        });
      case "document.extract":
        return JSON.stringify({
          fields: [
            quote("annual_revenue", 2400000, "Revenue: EUR 2,400,000"),
            quote("ebitda", 360000, "EBITDA: EUR 360,000"),
            quote("total_debt", 900000, "Total debt: EUR 900,000"),
            quote("cash", 260000, "Cash and cash equivalents: EUR 260,000"),
            quote(
              "monthly_operating_expenses",
              170000,
              "Average monthly operating expenses paid: EUR 170,000",
            ),
            quote("monthly_debt_service", 18000, "EUR 18,000"),
            quote("years_in_business", 10, "10 years in business"),
            quote("top_customer_share", 0.22, "represents 22% of annual revenue"),
          ],
        });
      case "policy.findings":
        return JSON.stringify({
          findings: [
            {
              rule_summary: "Minimum DSCR 1.25",
              applies: true,
              satisfied: true,
              cited_sections: ["4.2"],
            },
          ],
          covered: true,
        });
      case "decision.synthesize":
        return JSON.stringify({
          outcome: "approve",
          confidence: 0.9,
          rationale: "DSCR 1.67, band A.",
          cited_sections: ["4.2"],
        });
      case "review.judge":
        return JSON.stringify({ scores, passed: true, action: "accept" });
      default:
        throw new Error(`unexpected prompt ${name}`);
    }
  });

const riskTool = {
  call: async () => ({
    probability_of_default: 0.018,
    risk_band: "A",
    model_version: "lumen-risk@1",
    top_factors: [{ feature: "dscr", contribution: -0.017 }],
    explanation: "Probability of default 1.8% (band A).",
  }),
};

let services: Services | undefined;
afterEach(() => services?.close());

async function app() {
  services = await testServices(agentModel(), { tools: riskTool });
  return buildApp({ services });
}

const submit = (a: Awaited<ReturnType<typeof app>>, key: string, payload: unknown = bakery) =>
  a.inject({
    method: "POST",
    url: "/v1/cases",
    headers: { "idempotency-key": key },
    payload: payload as object,
  });

describe("/v1/cases", () => {
  it("accepts an application, then the worker produces a recommendation", async () => {
    const a = await app();

    const created = await submit(a, "idem-key-0001");
    expect(created.statusCode).toBe(202);
    const { case_id } = created.json();
    expect(created.headers.location).toBe(`/v1/cases/${case_id}`);
    expect((await a.inject({ url: `/v1/cases/${case_id}` })).json()).toMatchObject({
      status: "received",
    });

    await services?.processCase.processNext();

    const view = (await a.inject({ url: `/v1/cases/${case_id}` })).json();
    expect(view).toMatchObject({
      status: "recommended",
      recommendation: {
        outcome: "approve",
        risk: { risk_band: "A" },
        citations: [{ section_id: "4.2" }],
      },
      escalation_reasons: [],
      versions: { policy: "2026.1", risk_model: "lumen-risk@1" },
    });
    expect(view.steps).toHaveLength(5);
  }, 60_000);

  it("is idempotent: same key and payload return the same case; a different payload conflicts", async () => {
    const a = await app();
    const first = (await submit(a, "idem-key-0002")).json();

    const again = await submit(a, "idem-key-0002");
    const conflict = await submit(a, "idem-key-0002", { ...bakery, requested_amount: 5000 });

    expect(again.statusCode).toBe(200);
    expect(again.json().case_id).toBe(first.case_id);
    expect(conflict.statusCode).toBe(409);
  }, 30_000);

  it("rejects a missing Idempotency-Key and an invalid application with 400", async () => {
    const a = await app();

    const noKey = await a.inject({ method: "POST", url: "/v1/cases", payload: bakery });
    const invalid = await submit(a, "idem-key-0003", { ...bakery, documents: [] });

    expect(noKey.statusCode).toBe(400);
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ code: "invalid_submission" });
  }, 30_000);

  it("returns 404 for an unknown case", async () => {
    const a = await app();

    const res = await a.inject({ url: "/v1/cases/case_missing" });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ code: "case_not_found" });
  }, 30_000);
});
