import type { z } from "zod";
import { CaseSubmission } from "./case";
import { ExtractionDraft, PolicyFindingsDraft, RecommendationDraft } from "./drafts";
import { ExtractionResult } from "./extraction";
import { PlanDraft } from "./plan";
import { PolicyFindings } from "./policy";
import { PolicyAnswer, PolicyAnswerDraft } from "./policy-answer";
import { Recommendation } from "./recommendation";
import { RerankResult } from "./rerank";
import { ReviewResult } from "./review";
import { RiskAssessment } from "./risk";

/** Every top-level contract, keyed by the file name of its generated JSON Schema. */
export const CONTRACTS = {
  "case-submission": CaseSubmission,
  "extraction-draft": ExtractionDraft,
  "extraction-result": ExtractionResult,
  "policy-answer": PolicyAnswer,
  "policy-answer-draft": PolicyAnswerDraft,
  "plan-draft": PlanDraft,
  "policy-findings": PolicyFindings,
  "policy-findings-draft": PolicyFindingsDraft,
  "risk-assessment": RiskAssessment,
  recommendation: Recommendation,
  "recommendation-draft": RecommendationDraft,
  "rerank-result": RerankResult,
  "review-result": ReviewResult,
} as const satisfies Record<string, z.ZodType>;

export type ContractName = keyof typeof CONTRACTS;
