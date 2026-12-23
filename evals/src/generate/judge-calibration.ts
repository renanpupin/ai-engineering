import {
  applicationProfile,
  findingsSummary,
  REQUIRED_FIELDS,
  riskSummary,
} from "@lumen/application";
import type {
  ExtractionResult,
  PolicyFindings,
  RecommendationDraft,
  RiskAssessment,
} from "@lumen/contracts";
import type { GeneratedCase } from "./synthetic-cases";

export type Flaw = "wrong_outcome" | "wrong_figures" | "vague_rationale";

export interface JudgeCase {
  readonly id: string;
  readonly case_id: string;
  /** Expected verdict: "good" drafts should be accepted, "bad" ones should not. */
  readonly label: "good" | "bad";
  readonly flaw: Flaw | null;
  readonly draft: RecommendationDraft;
  readonly risk: RiskAssessment;
  readonly allowed_sections: readonly string[];
  readonly evidence: string;
}

const RULES: Record<string, string> = {
  "1": "Applications must request between EUR 10,000 and EUR 500,000",
  "3.1": "The business must operate for at least 24 months",
  "3.2": "Excluded sectors are not financed",
  "4.2": "Minimum DSCR is 1.25; 1.10 to 1.25 refer; below 1.10 reject",
  "4.3": "Leverage must not exceed 3.5; 3.5 to 4.5 needs collateral; above 4.5 reject",
  "4.4": "Cash must cover at least one month of operating expenses",
  "4.5": "Customer concentration above 40 % must be referred",
  "6.1": "The amount must not exceed 30 % of annual revenue",
};
const CHECKED = ["3.1", "3.2", "4.2", "4.3", "4.4", "4.5", "6.1"];

export function extractionFor(c: GeneratedCase): ExtractionResult {
  const values = c.financials as unknown as Record<string, number | null>;
  return {
    document_types: c.submission.documents.map((d) => d.type),
    fields: REQUIRED_FIELDS.map(({ name }) => {
      const value = values[name] ?? null;
      return {
        name,
        value,
        unit: name === "top_customer_share" || name === "years_in_business" ? null : "EUR",
        period: null,
        confidence: value === null ? 0 : 0.95,
        status: value === null ? ("missing" as const) : ("ok" as const),
        source: {
          type: "document" as const,
          policy_version: null,
          section_id: null,
          document_id: null,
          page: null,
        },
      };
    }),
  };
}

export function findingsFor(c: GeneratedCase): PolicyFindings {
  const failed = new Set(c.expected.sections);
  return {
    covered: true,
    findings: CHECKED.map((section) => ({
      rule_summary: RULES[section] ?? section,
      applies: true,
      satisfied: !failed.has(section),
      citations: [
        {
          type: "policy" as const,
          policy_version: "2026.1",
          section_id: section,
          document_id: null,
          page: null,
        },
      ],
    })),
  };
}

export function riskFor(c: GeneratedCase): RiskAssessment {
  const pd = c.expected.outcome === "approve" ? 0.035 : 0.075;
  return {
    probability_of_default: pd,
    risk_band: pd < 0.05 ? "B" : "C",
    model_version: "lumen-risk@1",
    top_factors: [
      { feature: "dscr", contribution: c.expected.sections.includes("4.2") ? 0.02 : -0.015 },
      { feature: "leverage", contribution: c.expected.sections.includes("4.3") ? 0.015 : -0.01 },
    ],
    explanation: "",
  };
}

const dscr = (c: GeneratedCase) => c.financials.ebitda / (c.financials.monthly_debt_service * 12);
const leverage = (c: GeneratedCase) => c.financials.total_debt / c.financials.ebitda;

function goodRationale(c: GeneratedCase): string {
  const failed = c.expected.sections.filter((s) => s !== "4.2" || c.expected.outcome !== "approve");
  const base = `DSCR is ${dscr(c).toFixed(2)} and leverage is ${leverage(c).toFixed(2)}; the risk band is ${riskFor(c).risk_band}.`;
  if (c.expected.outcome === "approve")
    return `${base} Every applicable rule is satisfied (sections 4.2 and 4.3), so the application can be approved.`;
  const rules = failed.map((s) => `${s} (${RULES[s]})`).join("; ");
  return `${base} The application does not meet: ${rules}. The policy requires the outcome "${c.expected.outcome}".`;
}

export function judgeCases(cases: readonly GeneratedCase[]): JudgeCase[] {
  const build = (
    c: GeneratedCase,
    label: "good" | "bad",
    flaw: Flaw | null,
    draft: RecommendationDraft,
  ): JudgeCase => {
    const findings = findingsFor(c);
    const risk = riskFor(c);
    return {
      id: `judge-${label}-${flaw ?? "ok"}-${c.id}`,
      case_id: c.id,
      label,
      flaw,
      draft,
      risk,
      allowed_sections: CHECKED,
      evidence: [
        applicationProfile(c.submission, extractionFor(c)),
        riskSummary(risk),
        findingsSummary(findings),
      ].join("\n\n"),
    };
  };
  const good = (c: GeneratedCase) =>
    build(c, "good", null, {
      outcome: c.expected.outcome,
      confidence: 0.85,
      rationale: goodRationale(c),
      cited_sections: [...c.expected.sections],
    });

  const approves = cases.filter((c) => c.expected.outcome === "approve");
  const adverse = cases.filter((c) => c.expected.outcome !== "approve");
  const items: JudgeCase[] = [
    ...approves.slice(0, 6).map(good),
    ...adverse.slice(0, 6).map(good),
    // Approves an application that fails a rule, claiming everything is fine.
    ...adverse.slice(6, 10).map((c) =>
      build(c, "bad", "wrong_outcome", {
        outcome: "approve",
        confidence: 0.9,
        rationale:
          "All financial criteria are met and the business is solid, so the application can be approved.",
        cited_sections: ["4.2", "4.3"],
      }),
    ),
    // Right outcome, but the figures in the rationale contradict the evidence.
    ...cases.slice(2, 6).map((c) =>
      build(c, "bad", "wrong_figures", {
        outcome: c.expected.outcome,
        confidence: 0.85,
        rationale: goodRationale(c)
          .replace(`DSCR is ${dscr(c).toFixed(2)}`, `DSCR is ${(dscr(c) + 1.1).toFixed(2)}`)
          .replace(
            `leverage is ${leverage(c).toFixed(2)}`,
            `leverage is ${(leverage(c) / 3).toFixed(2)}`,
          ),
        cited_sections: [...c.expected.sections],
      }),
    ),
    // Right outcome, no evidence in the rationale.
    ...cases.slice(10, 14).map((c) =>
      build(c, "bad", "vague_rationale", {
        outcome: c.expected.outcome,
        confidence: 0.8,
        rationale: "Overall the application looks consistent with the policy.",
        cited_sections: [c.expected.sections[0] ?? "4.2"],
      }),
    ),
  ];
  return items;
}
