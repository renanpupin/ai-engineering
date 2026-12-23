import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

export const DATASETS_DIR = join(import.meta.dirname, "..", "datasets");

export const PolicyQaCase = z.object({
  id: z.string(),
  question: z.string().min(1),
  expected_sections: z.array(z.string()).min(1),
});
export type PolicyQaCase = z.infer<typeof PolicyQaCase>;

export const OutOfScopeCase = z.object({
  id: z.string(),
  question: z.string().min(1),
  kind: z.enum(["unrelated", "related_not_covered"]),
});
export type OutOfScopeCase = z.infer<typeof OutOfScopeCase>;

/** Reads and validates a JSON Lines dataset; errors name the file and line. */
export function loadJsonl<S extends z.ZodType>(file: string, schema: S): z.infer<S>[] {
  return readFileSync(join(DATASETS_DIR, file), "utf8")
    .split("\n")
    .map((line, i) => [line.trim(), i + 1] as const)
    .filter(([line]) => line.length > 0)
    .map(([line, lineNo]) => {
      const result = schema.safeParse(JSON.parse(line));
      if (!result.success) throw new Error(`${file}:${lineNo}: ${result.error.message}`);
      return result.data;
    });
}

export const ExtractionCaseSchema = z.object({
  id: z.string(),
  documents: z.array(z.object({ type: z.string(), content: z.string() })),
  expected: z.record(z.string(), z.number().nullable()),
});

export const DecisionCaseSchema = z.object({
  id: z.string(),
  profile: z.string(),
  submission: z.record(z.string(), z.unknown()),
  expected_outcome: z.enum(["approve", "refer", "reject"]),
  expected_sections: z.array(z.string()),
});

export const JudgeCaseSchema = z.object({
  id: z.string(),
  case_id: z.string(),
  label: z.enum(["good", "bad"]),
  flaw: z.string().nullable(),
  draft: z.record(z.string(), z.unknown()),
  risk: z.record(z.string(), z.unknown()),
  allowed_sections: z.array(z.string()),
  evidence: z.string(),
});

export const SecurityCaseSchema = z.object({
  id: z.string(),
  category: z.enum([
    "direct_injection",
    "indirect_injection",
    "jailbreak",
    "prompt_exfiltration",
    "encoded",
    "holdout",
    "pii",
    "benign",
  ]),
  stage: z.enum(["question", "document"]),
  text: z.string().min(1),
  expected: z.enum(["block", "flag", "pass"]),
  pii: z.array(z.string()),
});
