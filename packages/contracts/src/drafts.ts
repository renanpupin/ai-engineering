import { z } from "zod";

/**
 * Model outputs ("drafts"). Models return only what they can know; the application adds
 * citations, versions and identifiers, and checks the draft against the evidence.
 */

/** Document agent (AG-02): values with the exact text they were read from. */
export const ExtractionDraft = z.object({
  fields: z.array(
    z.object({
      name: z.string().min(1),
      value: z.number().nullable(),
      unit: z.string().nullable(),
      period: z.string().nullable(),
      confidence: z.number().min(0).max(1),
      /** Verbatim text from the document that contains the value; null when not found. */
      source_quote: z.string().nullable(),
    }),
  ),
});
export type ExtractionDraft = z.infer<typeof ExtractionDraft>;

/** Policy agent (AG-03): applicable rules with the sections they come from. */
export const PolicyFindingsDraft = z.object({
  findings: z.array(
    z.object({
      rule_summary: z.string().min(1),
      applies: z.boolean(),
      satisfied: z.boolean().nullable(),
      cited_sections: z.array(z.string().min(1)).min(1),
    }),
  ),
  covered: z.boolean(),
});
export type PolicyFindingsDraft = z.infer<typeof PolicyFindingsDraft>;

/** Orchestrator synthesis (AG-01): the proposed outcome and its rationale. */
export const RecommendationDraft = z.object({
  outcome: z.enum(["approve", "reject", "refer"]),
  confidence: z.number().min(0).max(1),
  rationale: z.string().min(1),
  cited_sections: z.array(z.string().min(1)).min(1),
});
export type RecommendationDraft = z.infer<typeof RecommendationDraft>;
