import { z } from "zod";
import { Citation } from "./citation";

/**
 * What the Policy agent's model must return (structured output). It cites section ids only;
 * the application turns them into full citations after checking they were in the context.
 */
export const PolicyAnswerDraft = z.object({
  answer: z.string().min(1),
  /** false → the retrieved policy sections do not answer the question (FR-012). */
  covered: z.boolean(),
  cited_sections: z.array(z.string().min(1)),
});
export type PolicyAnswerDraft = z.infer<typeof PolicyAnswerDraft>;

/** Answer to an analyst's policy question, grounded in the credit policy (FR-011, FR-012). */
export const PolicyAnswer = z
  .object({
    answer: z.string().min(1),
    covered: z.boolean(),
    policy_version: z.string().nullable(),
    citations: z.array(Citation),
  })
  .refine((a) => !a.covered || a.citations.length > 0, {
    message: "a covered answer must cite at least one policy section",
    path: ["citations"],
  });
export type PolicyAnswer = z.infer<typeof PolicyAnswer>;
