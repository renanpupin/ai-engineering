import { z } from "zod";

export const CriterionScore = z.object({
  criterion: z.enum([
    "groundedness",
    "citation_validity",
    "policy_compliance",
    "completeness",
    "risk_consistency",
  ]),
  score: z.number().min(0).max(1),
  issues: z.array(z.string()),
});
export type CriterionScore = z.infer<typeof CriterionScore>;

export const ReviewResult = z.object({
  scores: z.array(CriterionScore),
  passed: z.boolean(),
  action: z.enum(["accept", "revise", "escalate"]),
});
export type ReviewResult = z.infer<typeof ReviewResult>;
