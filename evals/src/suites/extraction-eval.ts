import { DocumentAgent, type LLMProvider, type PromptRegistry } from "@lumen/application";
import type { CaseSubmission } from "@lumen/contracts";
import type { MetricSpec } from "../baseline";
import { compareField, type FieldOutcome } from "../metrics/extraction";

export interface ExtractionCase {
  readonly id: string;
  readonly documents: CaseSubmission["documents"];
  readonly expected: Readonly<Record<string, number | null>>;
}

export const EXTRACTION_GATES: readonly MetricSpec[] = [
  { key: "field_accuracy", label: "M-Q05 extraction accuracy", direction: "higher", target: 0.95 },
  {
    key: "hallucinated_rate",
    label: "M-Q06 hallucinated field rate",
    direction: "lower",
    target: 0.005,
    tolerance: 0.005,
  },
];

/** EV-04: Document agent on DS-03 (synthetic documents with ground truth). */
export async function runExtractionEval(deps: {
  llm: LLMProvider;
  prompts: PromptRegistry;
  promptRef: string;
  cases: readonly ExtractionCase[];
}) {
  const agent = new DocumentAgent({
    llm: deps.llm,
    prompts: deps.prompts,
    promptRef: deps.promptRef,
  });
  const perCase: { id: string; error?: string; fields: FieldOutcome[] }[] = [];
  for (const c of deps.cases) {
    const submission = {
      applicant: { business_name: "eval", sector: "eval", country: "PT" },
      requested_amount: 10_000,
      term_months: 12,
      purpose: "eval",
      documents: c.documents,
    } satisfies CaseSubmission;
    try {
      const result = await agent.run(submission);
      perCase.push({
        id: c.id,
        fields: result.fields.map((f) => compareField(f, c.expected[f.name] ?? null)),
      });
    } catch (error) {
      perCase.push({ id: c.id, error: (error as Error).message, fields: [] });
    }
  }
  const fields = perCase.flatMap((c) => c.fields);
  const total = deps.cases.length * 8;
  return {
    metrics: {
      field_accuracy: fields.filter((f) => f.correct).length / total,
      hallucinated_rate: fields.filter((f) => f.hallucinated).length / total,
      grounded_rate: fields.filter((f) => f.status === "ok").length / total,
      failed_cases: perCase.filter((c) => c.error).length / deps.cases.length,
    },
    perCase,
  };
}
