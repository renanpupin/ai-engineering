import { z } from "zod";
import { Citation } from "./citation";
import { PolicyFindings } from "./policy";
import { RiskAssessment } from "./risk";

export const Recommendation = z.object({
  outcome: z.enum(["approve", "reject", "refer"]),
  confidence: z.number().min(0).max(1),
  risk: RiskAssessment,
  findings: PolicyFindings,
  rationale: z.string().min(1),
  citations: z.array(Citation).min(1),
  escalation_reasons: z.array(z.string()),
});
export type Recommendation = z.infer<typeof Recommendation>;
