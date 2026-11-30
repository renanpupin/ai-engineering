import { z } from "zod";

export const FeatureAttribution = z.object({
  feature: z.string().min(1),
  /** Signed contribution to the probability of default. */
  contribution: z.number(),
});
export type FeatureAttribution = z.infer<typeof FeatureAttribution>;

/** Produced by the Python `lumen-risk` MCP server; validated on both sides. */
export const RiskAssessment = z.object({
  probability_of_default: z.number().min(0).max(1),
  risk_band: z.enum(["A", "B", "C", "D", "E"]),
  model_version: z.string().min(1),
  top_factors: z.array(FeatureAttribution),
  explanation: z.string(),
});
export type RiskAssessment = z.infer<typeof RiskAssessment>;
