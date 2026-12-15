import type { z } from "zod";
import { ExtractionResult } from "./extraction";
import { PolicyFindings } from "./policy";
import { PolicyAnswer, PolicyAnswerDraft } from "./policy-answer";
import { Recommendation } from "./recommendation";
import { RerankResult } from "./rerank";
import { ReviewResult } from "./review";
import { RiskAssessment } from "./risk";

/** Every top-level contract, keyed by the file name of its generated JSON Schema. */
export const CONTRACTS = {
  "extraction-result": ExtractionResult,
  "policy-answer": PolicyAnswer,
  "policy-answer-draft": PolicyAnswerDraft,
  "policy-findings": PolicyFindings,
  "risk-assessment": RiskAssessment,
  recommendation: Recommendation,
  "rerank-result": RerankResult,
  "review-result": ReviewResult,
} as const satisfies Record<string, z.ZodType>;

export type ContractName = keyof typeof CONTRACTS;
