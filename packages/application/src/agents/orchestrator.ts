import {
  type CaseSubmission,
  type PlanDraft,
  type Recommendation,
  validatorFor,
} from "@lumen/contracts";
import {
  createRecommendation,
  type Recommendation as DomainRecommendation,
  type EscalationPolicy,
  type EscalationReason,
  evaluateEscalation,
} from "@lumen/domain";
import {
  createGuardrails,
  type GuardrailEvent,
  type Guardrails,
} from "../guardrails/guardrail-chain";
import { completeStructured } from "../llm/complete-structured";
import type { CaseArtifacts, CaseRecord, StepRecord } from "../ports/case-repository";
import type { LLMProvider } from "../ports/llm-provider";
import type { PromptRegistry } from "../ports/prompt-registry";
import { scopedTools, type ToolGateway } from "../ports/tool-gateway";
import { promptRef, renderPrompt } from "../prompts/render-prompt";
import type { PolicyRetriever } from "../retrieval/policy-retriever";
import { applicationProfile } from "./application-profile";
import { CaseBudget, type CaseLimits } from "./case-budget";
import {
  DecisionSynthesizer,
  type Draft,
  findingSections,
  findingsSummary,
  riskSummary,
} from "./decision-synthesizer";
import { DocumentAgent } from "./document-agent";
import { missingFields } from "./extracted-fields";
import { DEFAULT_PLAN, levels, validatePlan } from "./plan";
import { PolicyAgent } from "./policy-agent";
import { ReviewerAgent } from "./reviewer-agent";
import { RiskAgent } from "./risk-agent";

export interface PromptRefs {
  readonly plan: string;
  readonly extract: string;
  readonly findings: string;
  readonly synthesize: string;
  readonly review: string;
}

export interface OrchestratorDeps {
  readonly llm: LLMProvider;
  readonly prompts: PromptRegistry;
  readonly promptRefs: PromptRefs;
  readonly retriever: PolicyRetriever;
  readonly tools: ToolGateway;
  readonly escalation: EscalationPolicy;
  readonly limits: CaseLimits;
  /** Input and output guardrails (FR-053). Defaults to the standard chains. */
  readonly guardrails?: Guardrails;
  readonly now?: () => Date;
}

export type OrchestrationOutcome =
  | {
      readonly kind: "completed";
      readonly recommendation: DomainRecommendation;
      readonly reasons: EscalationReason[];
    }
  | { readonly kind: "failed"; readonly error: string };

const AGENT_DESCRIPTIONS = [
  "- document: extracts financial figures from the application's documents",
  "- policy: finds the credit policy rules that apply and checks them",
  "- risk: scores the probability of default with the approved risk model (tool)",
  "- reviewer: drafts the recommendation and reviews it as an independent judge",
].join("\n");

/** Mutable working memory of one run (short-term memory, FR-034). */
interface Work {
  artifacts: Omit<CaseArtifacts, "steps" | "usage" | "versions">;
  policyVersion?: string;
  draft?: Draft;
}

/**
 * AG-01: plans, executes the plan level by level (independent steps in parallel), synthesizes
 * and reviews the recommendation, and applies the escalation rules. Every path ends in a
 * recommendation or a visible failure, never a silent skip (FR-032, NFR-R05).
 */
export class Orchestrator {
  constructor(private readonly deps: OrchestratorDeps) {}

  async run(
    record: CaseRecord,
  ): Promise<{ artifacts: CaseArtifacts; outcome: OrchestrationOutcome }> {
    const budget = new CaseBudget(this.deps.limits);
    const llm = budget.meter(this.deps.llm);
    const { prompts, promptRefs } = this.deps;
    const agents = {
      document: new DocumentAgent({ llm, prompts, promptRef: promptRefs.extract }),
      policy: new PolicyAgent({
        llm,
        prompts,
        promptRef: promptRefs.findings,
        retriever: this.deps.retriever,
      }),
      risk: new RiskAgent({ tools: scopedTools(this.deps.tools, RiskAgent.TOOLS) }),
      synthesizer: new DecisionSynthesizer({ llm, prompts, promptRef: promptRefs.synthesize }),
      reviewer: new ReviewerAgent({ llm, prompts, promptRef: promptRefs.review }),
    };
    const steps: StepRecord[] = [];
    const work: Work = { artifacts: {} };
    const guardrails = this.deps.guardrails ?? createGuardrails();
    const guardrailEvents: GuardrailEvent[] = [];
    // Input guardrails run before any agent sees the application (SEC-01, SEC-02, SEC-03).
    const submission = guardInput(record.submission, guardrails, guardrailEvents);

    const step = async (id: string, agent: string, fn: () => Promise<void>): Promise<boolean> => {
      const started = this.now();
      const before = budget.snapshot();
      let error: string | undefined;
      try {
        budget.startStep(agent);
        await fn();
      } catch (e) {
        error = `${(e as Error).name}: ${(e as Error).message}`;
      }
      const after = budget.snapshot();
      steps.push({
        id,
        agent,
        status: error ? "failed" : "succeeded",
        startedAt: started.toISOString(),
        durationMs: this.now().getTime() - started.getTime(),
        inputTokens: after.inputTokens - before.inputTokens,
        outputTokens: after.outputTokens - before.outputTokens,
        costUsd: after.costUsd - before.costUsd,
        ...(error ? { error } : {}),
      });
      return !error;
    };

    // 1. Plan (plan-and-execute): the model proposes, code validates, fallback if invalid.
    let plan: PlanDraft & { source: "model" | "fallback" } = {
      ...DEFAULT_PLAN,
      source: "fallback",
    };
    await step("plan", "orchestrator", async () => {
      const proposed = await this.plan(llm, applicationProfile(submission));
      if (validatePlan(proposed).length === 0) plan = { ...proposed, source: "model" };
    });
    work.artifacts = { plan };

    // 2. Execute the plan level by level.
    const handlers: Record<string, () => Promise<void>> = {
      document: async () => {
        work.artifacts = { ...work.artifacts, extraction: await agents.document.run(submission) };
      },
      policy: async () => {
        const result = await agents.policy.run(
          applicationProfile(submission, work.artifacts.extraction),
        );
        work.policyVersion = result.policyVersion;
        work.artifacts = { ...work.artifacts, findings: result.findings };
      },
      risk: async () => {
        const extraction = required(work.artifacts.extraction, "extraction");
        work.artifacts = { ...work.artifacts, risk: await agents.risk.run(extraction) };
      },
      reviewer: async () => {
        const input = {
          applicationSummary: applicationProfile(submission, work.artifacts.extraction),
          extractionSummary: extractionSummary(work),
          risk: required(work.artifacts.risk, "risk"),
          findings: required(work.artifacts.findings, "findings"),
          policyVersion: work.policyVersion ?? "unknown",
        };
        const allowedSections = findingSections(input.findings);
        const evidence = [
          input.applicationSummary,
          riskSummary(input.risk),
          findingsSummary(input.findings),
        ].join("\n\n");
        let draft = await agents.synthesizer.run(input);
        let review = await agents.reviewer.run({
          draft,
          risk: input.risk,
          allowedSections,
          evidence,
        });
        if (review.action === "revise") {
          const issues = review.scores.flatMap((s) => s.issues);
          draft = await agents.synthesizer.run({ ...input, reviewIssues: issues });
          review = await agents.reviewer.run({
            draft,
            risk: input.risk,
            allowedSections,
            evidence,
          });
          if (review.action === "revise") review = { ...review, action: "escalate" };
        }
        work.draft = draft;
        work.artifacts = { ...work.artifacts, review };
      },
    };

    let failed: string | undefined;
    for (const level of levels(plan) ?? []) {
      const results = await Promise.all(
        level.map((s) =>
          step(
            s.id,
            s.agent,
            handlers[s.agent] ?? (() => Promise.reject(new Error(`no handler for ${s.agent}`))),
          ),
        ),
      );
      if (results.includes(false)) {
        failed = steps
          .filter((s) => s.status === "failed")
          .map((s) => `${s.agent}: ${s.error}`)
          .join("; ");
        break;
      }
    }

    const artifacts = (recommendation?: Recommendation): CaseArtifacts => ({
      ...work.artifacts,
      ...(recommendation ? { recommendation } : {}),
      ...(guardrailEvents.length > 0 ? { guardrails: guardrailEvents } : {}),
      steps,
      usage: budget.snapshot(),
      versions: {
        policy: work.policyVersion ?? "unknown",
        risk_model: work.artifacts.risk?.model_version ?? "unknown",
        escalation_policy: this.deps.escalation.version,
        autonomy: "L1",
        prompts: Object.values(promptRefs).join(","),
      },
    });

    if (failed || !work.draft) {
      return {
        artifacts: artifacts(),
        outcome: { kind: "failed", error: failed ?? "no recommendation produced" },
      };
    }

    // 3. Escalation rules (domain) decide whether a human must review (FR-050).
    // Output guardrail: the rationale is shown to people and stored, so it must carry no PII.
    const rationale = guardrails.output.run(work.draft.rationale, {
      stage: "output",
      target: "rationale",
    });
    guardrailEvents.push(...rationale.events);
    const draft = { ...work.draft, rationale: rationale.text };
    const domainRecommendation = createRecommendation({
      outcome: draft.outcome,
      confidence: draft.confidence,
      citationCount: draft.cited_sections.length,
    });
    const extraction = required(work.artifacts.extraction, "extraction");
    const review = required(work.artifacts.review, "review");
    const reasons = evaluateEscalation(
      {
        recommendation: domainRecommendation,
        requestedAmount: submission.requested_amount,
        missingFields: missingFields(extraction),
        reviewerAction: review.action,
        guardrailFlagged: guardrailEvents.some((e) => e.action !== "redact"),
        budgetExceeded: false,
      },
      this.deps.escalation,
    );
    const recommendation: Recommendation = {
      outcome: draft.outcome,
      confidence: draft.confidence,
      risk: required(work.artifacts.risk, "risk"),
      findings: required(work.artifacts.findings, "findings"),
      rationale: draft.rationale,
      citations: [...new Set(draft.cited_sections)].map((sectionId) => ({
        type: "policy" as const,
        policy_version: work.policyVersion ?? null,
        section_id: sectionId,
        document_id: null,
        page: null,
      })),
      escalation_reasons: reasons,
    };
    return {
      artifacts: artifacts(recommendation),
      outcome: { kind: "completed", recommendation: domainRecommendation, reasons },
    };
  }

  private async plan(llm: LLMProvider, summary: string): Promise<PlanDraft> {
    const template = await this.deps.prompts.get(this.deps.promptRefs.plan);
    const { value } = await completeStructured(
      llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, {
          available_agents: AGENT_DESCRIPTIONS,
          application_summary: summary,
        }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: promptRef(template),
      },
      validatorFor("plan-draft"),
    );
    return value;
  }

  private now(): Date {
    return this.deps.now?.() ?? new Date();
  }
}

function required<T>(value: T | undefined, name: string): T {
  if (value === undefined) throw new Error(`Missing ${name}: a previous step did not produce it.`);
  return value;
}

function extractionSummary(work: Work): string {
  return (work.artifacts.extraction?.fields ?? [])
    .map(
      (f) =>
        `- ${f.name}: ${f.value ?? "missing"}${f.status === "low_confidence" ? " (low confidence)" : ""}`,
    )
    .join("\n");
}

/**
 * Runs the document guardrails on every free-text field of the application. PII is redacted;
 * injection attempts are flagged, which sends the case to a human (security-governance.md §4).
 */
function guardInput(
  submission: CaseSubmission,
  guardrails: Guardrails,
  events: GuardrailEvent[],
): CaseSubmission {
  const guard = (text: string, target: string) => {
    const result = guardrails.document.run(text, { stage: "document", target });
    events.push(...result.events);
    return result.text;
  };
  return {
    ...submission,
    purpose: guard(submission.purpose, "purpose"),
    documents: submission.documents.map((d, i) => ({
      ...d,
      content: guard(d.content, `doc-${i + 1}`),
    })),
  };
}
