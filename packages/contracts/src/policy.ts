import { z } from "zod";
import { Citation } from "./citation";

export const PolicyFinding = z.object({
  rule_summary: z.string().min(1),
  applies: z.boolean(),
  satisfied: z.boolean().nullable(),
  citations: z.array(Citation).min(1),
});
export type PolicyFinding = z.infer<typeof PolicyFinding>;

export const PolicyFindings = z.object({
  findings: z.array(PolicyFinding),
  /** false → the policy does not cover the question and the agent abstains (FR-012). */
  covered: z.boolean(),
});
export type PolicyFindings = z.infer<typeof PolicyFindings>;
