import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { CaseSubmission } from "@lumen/contracts";
import {
  DEFAULT_PLAN,
  Orchestrator,
  type OrchestratorDeps,
  ProcessCase,
  SubmitCase,
  type ToolGateway,
} from "../../src";
import { FakeTools, InMemoryCaseRepository } from "./in-memory-cases";
import { InMemoryPrompts } from "./in-memory-prompts";
import { ragFixture } from "./rag-fixture";
import { RoutedLLM } from "./routed-llm";

export const bakery: CaseSubmission = JSON.parse(
  readFileSync(
    join(import.meta.dirname, "..", "..", "..", "..", "data", "applications", "strong-bakery.json"),
    "utf8",
  ),
);

const field = (name: string, value: number | null, quote: string | null, confidence = 0.95) => ({
  name,
  value,
  unit: "EUR",
  period: "FY2025",
  confidence,
  source_quote: quote,
});

export const groundedExtraction = {
  fields: [
    field("annual_revenue", 2400000, "Revenue: EUR 2,400,000"),
    field("ebitda", 360000, "EBITDA: EUR 360,000"),
    field("total_debt", 900000, "Total debt: EUR 900,000"),
    field("cash", 260000, "Cash and cash equivalents: EUR 260,000"),
    field(
      "monthly_operating_expenses",
      170000,
      "Average monthly operating expenses paid: EUR 170,000",
    ),
    field(
      "monthly_debt_service",
      18000,
      "Monthly loan repayments (principal and interest, including the requested loan): EUR 18,000",
    ),
    field("years_in_business", 10, "operating since 2016 (10 years in business)"),
    field("top_customer_share", 0.22, "represents 22% of annual revenue"),
  ],
};

export const findingsOk = {
  findings: [
    {
      rule_summary: "Minimum DSCR is 1.25",
      applies: true,
      satisfied: true,
      cited_sections: ["4.2"],
    },
  ],
  covered: true,
};

export const scores = (score: number) =>
  [
    "groundedness",
    "citation_validity",
    "policy_compliance",
    "completeness",
    "risk_consistency",
  ].map((criterion) => ({ criterion, score, issues: score < 0.7 ? ["needs work"] : [] }));

export const defaultRoutes = {
  "agents.plan": () => JSON.stringify(DEFAULT_PLAN),
  "document.extract": () => JSON.stringify(groundedExtraction),
  "policy.findings": () => JSON.stringify(findingsOk),
  "decision.synthesize": () =>
    JSON.stringify({
      outcome: "approve",
      confidence: 0.9,
      rationale: "DSCR 1.67 above 1.25; band B.",
      cited_sections: ["4.2"],
    }),
  "review.judge": () => JSON.stringify({ scores: scores(0.9), passed: true, action: "accept" }),
};

/** Variables each agent prompt uses; the real YAML prompts must declare the same (infra test). */
export const PROMPT_VARIABLES: Record<string, string[]> = {
  "agents.plan": ["available_agents", "application_summary"],
  "document.extract": ["required_fields", "documents"],
  "policy.findings": ["application_profile", "policy_version", "policy_context"],
  "decision.synthesize": [
    "application_summary",
    "extraction_summary",
    "risk_summary",
    "policy_version",
    "policy_findings",
  ],
  "review.judge": ["recommendation", "evidence"],
};

export const agentPrompts = new InMemoryPrompts(
  Object.entries(PROMPT_VARIABLES).map(([name, vars]) => ({
    name,
    version: "1.0.0",
    tier: "small" as const,
    temperature: 0,
    maxTokens: 500,
    system: `${name} system`,
    user: vars.map((v) => `${v}: {{${v}}}`).join("\n"),
  })),
);

/** Full workflow wiring with in-memory adapters; override any part per test. */
export async function caseFixture(
  overrides: {
    routes?: Partial<typeof defaultRoutes>;
    tools?: ToolGateway;
    limits?: OrchestratorDeps["limits"];
  } = {},
) {
  const { retriever } = await ragFixture();
  const llm = new RoutedLLM({ ...defaultRoutes, ...overrides.routes } as Record<
    string,
    () => string
  >);
  const tools = overrides.tools ?? new FakeTools();
  const repo = new InMemoryCaseRepository();
  const orchestrator = new Orchestrator({
    llm,
    prompts: agentPrompts,
    promptRefs: {
      plan: "agents.plan@1.0.0",
      extract: "document.extract@1.0.0",
      findings: "policy.findings@1.0.0",
      synthesize: "decision.synthesize@1.0.0",
      review: "review.judge@1.0.0",
    },
    retriever,
    tools,
    escalation: { version: "test", minConfidence: 0.75, maxAutoAmount: 150_000 },
    limits: overrides.limits ?? { maxSteps: 12, maxTokensPerCase: 50_000 },
  });
  let n = 0;
  const submit = new SubmitCase({ repo, newId: () => `case-${++n}` });
  const process = new ProcessCase({ repo, orchestrator });
  return { llm, tools, repo, submit, process };
}
