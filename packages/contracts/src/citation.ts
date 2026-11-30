import { z } from "zod";

export const Citation = z.object({
  type: z.enum(["policy", "document"]),
  policy_version: z.string().nullable(),
  section_id: z.string().nullable(),
  document_id: z.string().nullable(),
  page: z.number().int().positive().nullable(),
});
export type Citation = z.infer<typeof Citation>;
