import type { z } from "zod";
import { ExtractionResult } from "./extraction";
import { PolicyFindings } from "./policy";
import { Recommendation } from "./recommendation";
import { ReviewResult } from "./review";
import { RiskAssessment } from "./risk";

/** Every top-level contract, keyed by the file name of its generated JSON Schema. */
export const CONTRACTS = {
  "extraction-result": ExtractionResult,
  "policy-findings": PolicyFindings,
  "risk-assessment": RiskAssessment,
  recommendation: Recommendation,
  "review-result": ReviewResult,
} as const satisfies Record<string, z.ZodType>;

export type ContractName = keyof typeof CONTRACTS;
