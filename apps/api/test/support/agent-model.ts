import type { LLMRequest } from "@lumen/application";
import { FakeLLMProvider } from "@lumen/infrastructure";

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
export const agentModel = (
  decision: { outcome?: "approve" | "reject" | "refer"; rationale?: string } = {},
) =>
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
          outcome: decision.outcome ?? "approve",
          confidence: 0.9,
          rationale: decision.rationale ?? "DSCR 1.67, band A.",
          cited_sections: ["4.2"],
        });
      case "review.judge":
        return JSON.stringify({ scores, passed: true, action: "accept" });
      default:
        throw new Error(`unexpected prompt ${name}`);
    }
  });

export const riskTool = {
  call: async () => ({
    probability_of_default: 0.018,
    risk_band: "A",
    model_version: "lumen-risk@1",
    top_factors: [{ feature: "dscr", contribution: -0.017 }],
    explanation: "Probability of default 1.8% (band A).",
  }),
};
