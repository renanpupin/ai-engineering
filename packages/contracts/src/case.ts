import { z } from "zod";

export const DocumentType = z.enum([
  "balance_sheet",
  "income_statement",
  "bank_statement",
  "company_profile",
  "other",
]);

/**
 * A loan application submitted by an analyst (FR-030). Documents are text in Phase 4
 * (already OCR'd or exported); PDF and image parsing arrive with the docs MCP server.
 */
export const CaseSubmission = z.object({
  applicant: z.object({
    business_name: z.string().min(1).max(200),
    sector: z.string().min(1).max(100),
    country: z.string().length(2),
  }),
  requested_amount: z.number().positive(),
  term_months: z.number().int().min(1).max(120),
  purpose: z.string().min(1).max(500),
  documents: z
    .array(
      z.object({
        type: DocumentType,
        content: z.string().min(1).max(20_000),
      }),
    )
    .min(1)
    .max(5),
});
export type CaseSubmission = z.infer<typeof CaseSubmission>;
