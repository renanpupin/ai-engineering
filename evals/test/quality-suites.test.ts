// covers: EV-04, EV-05, EV-07 runners; ADR-0017 (record/replay gives identical results)
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_PLAN,
  type LLMProvider,
  type LLMRequest,
  type OrchestratorDeps,
} from "@lumen/application";
import {
  Cassette,
  FakeLLMProvider,
  FilePromptRegistry,
  RecordingLLMProvider,
} from "@lumen/infrastructure";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { judgeCases } from "../src/generate/judge-calibration";
import { generateCases } from "../src/generate/synthetic-cases";
import { createOfflineRetriever, ROOT } from "../src/harness";
import { runDecisionEval } from "../src/suites/decision-eval";
import { runExtractionEval } from "../src/suites/extraction-eval";
import { runJudgeEval } from "../src/suites/judge-eval";

const prompts = new FilePromptRegistry(join(ROOT, "prompts"));
const cases = generateCases(2026);
const SCORES = [
  "groundedness",
  "citation_validity",
  "policy_compliance",
  "completeness",
  "risk_consistency",
];

const LABELS: Record<string, RegExp> = {
  annual_revenue: /Revenue: ((?:EUR |€)[\d.,]+)/,
  ebitda: /EBITDA: ((?:EUR |€)[\d.,]+)/,
  total_debt: /Total debt: ((?:EUR |€)[\d.,]+)/,
  cash: /Cash and cash equivalents: ((?:EUR |€)[\d.,]+)/,
  monthly_operating_expenses: /operating expenses: ((?:EUR |€)[\d.,]+)/,
  monthly_debt_service: /requested loan: ((?:EUR |€)[\d.,]+)/,
  years_in_business: /in business for (\d+) years/,
  top_customer_share: /accounts for (\d+)% of annual revenue/,
};

/** A "perfect" extraction model: reads the values with regexes and quotes them. */
function extractingModel(text: string): string {
  return JSON.stringify({
    fields: Object.entries(LABELS).map(([name, re]) => {
      const m = re.exec(text);
      if (!m)
        return { name, value: null, unit: null, period: null, confidence: 0, source_quote: null };
      const digits = (m[1] ?? "").replace(/[^\d]/g, "");
      const value = name === "top_customer_share" ? Number(digits) / 100 : Number(digits);
      return { name, value, unit: null, period: null, confidence: 0.95, source_quote: m[0] };
    }),
  });
}

/** Only the user message: the system prompt has few-shot examples that would match the regexes. */
const promptText = (r: LLMRequest) =>
  r.messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join("\n");

describe("EV-04 extraction runner", () => {
  it("scores a perfect extractor at 100 % with no hallucinations", async () => {
    const result = await runExtractionEval({
      llm: new FakeLLMProvider((r) => extractingModel(promptText(r))),
      prompts,
      promptRef: "document.extract@1.0.0",
      cases: cases.slice(0, 6).map((c) => ({
        id: c.id,
        documents: c.submission.documents,
        expected: c.financials as never,
      })),
    });

    expect(result.metrics).toMatchObject({
      field_accuracy: 1,
      hallucinated_rate: 0,
      failed_cases: 0,
    });
  });

  it("does not count an invented value as accepted (quote check), but marks it incorrect", async () => {
    const inventing = new FakeLLMProvider((r) => {
      const draft = JSON.parse(extractingModel(promptText(r)));
      draft.fields[3] = { ...draft.fields[3], value: 999_000, source_quote: "Cash: EUR 999,000" };
      return JSON.stringify(draft);
    });

    const result = await runExtractionEval({
      llm: inventing,
      prompts,
      promptRef: "document.extract@1.0.0",
      cases: cases.slice(0, 2).map((c) => ({
        id: c.id,
        documents: c.submission.documents,
        expected: c.financials as never,
      })),
    });

    expect(result.metrics.hallucinated_rate).toBe(0);
    expect(result.metrics.field_accuracy).toBeCloseTo(14 / 16);
  });
});

describe("EV-07 judge runner", () => {
  it("shows that a judge accepting everything has chance-level agreement", async () => {
    const lenient = new FakeLLMProvider(() =>
      JSON.stringify({
        scores: SCORES.map((criterion) => ({ criterion, score: 0.9, issues: [] })),
        passed: true,
        action: "accept",
      }),
    );

    const result = await runJudgeEval({
      llm: lenient,
      prompts,
      promptRef: "review.judge@1.0.0",
      cases: judgeCases(cases),
    });

    expect(result.metrics.judge_kappa).toBeCloseTo(0);
    expect(result.metrics.false_accepts).toBe(12);
    expect(result.byFlaw.none).toBe(1);
  });
});

describe("EV-05 decision runner with record and replay", () => {
  let retriever: Awaited<ReturnType<typeof createOfflineRetriever>>;
  beforeAll(async () => {
    retriever = await createOfflineRetriever();
  }, 60_000);
  afterAll(() => retriever.close());

  const subset = [cases[0], cases[8], cases[16]]
    .filter((c) => c !== undefined)
    .map((c) => ({
      id: c.id,
      profile: c.profile,
      submission: c.submission,
      expected_outcome: c.expected.outcome,
      expected_sections: c.expected.sections,
    }));

  /** Answers like a model that follows the policy: outcome from the oracle, found by business name. */
  const policyModel = new FakeLLMProvider((r) => {
    const name = r.promptRef?.split("@")[0];
    const text = promptText(r);
    if (name === "agents.plan") return JSON.stringify(DEFAULT_PLAN);
    if (name === "document.extract") return extractingModel(text);
    if (name === "policy.findings") {
      return JSON.stringify({
        findings: [
          { rule_summary: "DSCR", applies: true, satisfied: true, cited_sections: ["4.2"] },
        ],
        covered: true,
      });
    }
    if (name === "decision.synthesize") {
      const c = cases.find((k) => text.includes(k.submission.applicant.business_name));
      return JSON.stringify({
        outcome: c?.expected.outcome ?? "refer",
        confidence: 0.9,
        rationale: "Per policy.",
        cited_sections: ["4.2"],
      });
    }
    return JSON.stringify({
      scores: SCORES.map((criterion) => ({ criterion, score: 0.9, issues: [] })),
      passed: true,
      action: "accept",
    });
  });
  const tools = {
    call: async () => ({
      probability_of_default: 0.04,
      risk_band: "B",
      model_version: "lumen-risk@1",
      top_factors: [],
      explanation: "",
    }),
  };

  const deps = (llm: LLMProvider): OrchestratorDeps => ({
    llm,
    prompts,
    promptRefs: {
      plan: "agents.plan@1.0.0",
      extract: "document.extract@1.0.0",
      findings: "policy.findings@1.0.0",
      synthesize: "decision.synthesize@1.0.0",
      review: "review.judge@1.0.0",
    },
    retriever: retriever.retriever,
    tools,
    escalation: { version: "1.0.0", minConfidence: 0.75, maxAutoAmount: 150_000 },
    limits: { maxSteps: 12, maxTokensPerCase: 60_000 },
  });

  it("reports agreement, and a replayed run gives identical metrics without calling the model", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "rec-")), "decisions.jsonl");
    const recorded = await runDecisionEval({
      orchestrator: deps(new RecordingLLMProvider(policyModel, new Cassette(file), "cache")),
      cases: subset,
    });
    const callsAfterRecording = policyModel.requests.length;

    const replayed = await runDecisionEval({
      orchestrator: deps(new RecordingLLMProvider(undefined, new Cassette(file), "replay")),
      cases: subset,
    });

    expect(recorded.metrics).toMatchObject({
      decision_agreement: 1,
      critical_errors: 0,
      failed_rate: 0,
    });
    expect(replayed.metrics).toEqual(recorded.metrics);
    expect(policyModel.requests.length).toBe(callsAfterRecording);
  }, 60_000);
});
