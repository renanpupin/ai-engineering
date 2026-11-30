import { z } from "zod";
import { Citation } from "./citation";

export const ExtractedField = z.object({
  name: z.string().min(1),
  value: z.union([z.number(), z.string()]).nullable(),
  unit: z.string().nullable(),
  period: z.string().nullable(),
  confidence: z.number().min(0).max(1),
  status: z.enum(["ok", "missing", "low_confidence"]),
  source: Citation,
});
export type ExtractedField = z.infer<typeof ExtractedField>;

export const ExtractionResult = z.object({
  fields: z.array(ExtractedField),
  document_types: z.array(z.string()),
});
export type ExtractionResult = z.infer<typeof ExtractionResult>;
