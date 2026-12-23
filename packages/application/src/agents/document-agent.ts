import type { CaseSubmission } from "@lumen/contracts";
import {
  type ExtractedField,
  type ExtractionDraft,
  type ExtractionResult,
  type Validator,
  validatorFor,
} from "@lumen/contracts";
import { completeStructured } from "../llm/complete-structured";
import type { LLMProvider } from "../ports/llm-provider";
import type { PromptRegistry } from "../ports/prompt-registry";
import { promptRef, renderPrompt } from "../prompts/render-prompt";
import { REQUIRED_FIELDS } from "./extracted-fields";

const MIN_CONFIDENCE = 0.6;

/**
 * AG-02: extracts the financial fields from the documents with few-shot structured output, then
 * checks every value against the text it claims to come from. A value whose quote is not in the
 * documents, or whose digits are not in the quote, is downgraded: never trusted (M-Q06).
 */
export class DocumentAgent {
  constructor(
    private readonly deps: { llm: LLMProvider; prompts: PromptRegistry; promptRef: string },
  ) {}

  async run(submission: CaseSubmission): Promise<ExtractionResult> {
    const template = await this.deps.prompts.get(this.deps.promptRef);
    const documents = submission.documents
      .map((d, i) => `[Document doc-${i + 1}: ${d.type}]\n${d.content}`)
      .join("\n\n");
    const { value } = await completeStructured(
      this.deps.llm,
      {
        tier: template.tier,
        messages: renderPrompt(template, {
          required_fields: REQUIRED_FIELDS.map((f) => `- ${f.name}: ${f.description}`).join("\n"),
          documents,
        }),
        maxTokens: template.maxTokens,
        temperature: template.temperature,
        promptRef: promptRef(template),
      },
      withOneEntryPerField(validatorFor("extraction-draft")),
    );

    const texts = submission.documents.map((d) => normalize(d.content));
    return {
      document_types: submission.documents.map((d) => d.type),
      fields: REQUIRED_FIELDS.map(({ name }) => {
        const draft = value.fields.find((f) => f.name === name);
        return toField(name, draft, texts);
      }),
    };
  }
}

function toField(
  name: string,
  draft: ExtractionDraft["fields"][number] | undefined,
  texts: readonly string[],
): ExtractedField {
  const docIndex = draft?.source_quote
    ? texts.findIndex((t) => t.includes(normalize(draft.source_quote ?? "")))
    : -1;
  const source = {
    type: "document" as const,
    policy_version: null,
    section_id: null,
    document_id: docIndex >= 0 ? `doc-${docIndex + 1}` : null,
    page: null,
  };
  if (!draft || draft.value === null) {
    return {
      name,
      value: null,
      unit: null,
      period: null,
      confidence: 0,
      status: "missing",
      source,
    };
  }
  const grounded = docIndex >= 0 && quoteContainsValue(draft.source_quote ?? "", draft.value);
  const status = grounded && draft.confidence >= MIN_CONFIDENCE ? "ok" : "low_confidence";
  return {
    name,
    value: draft.value,
    unit: draft.unit,
    period: draft.period,
    confidence: grounded ? draft.confidence : Math.min(draft.confidence, 0.3),
    status,
    source,
  };
}

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, " ").trim();

/** "EUR 2,400,000" contains 2400000; "22%" contains 0.22; "10 years" contains 10. */
export function quoteContainsValue(quote: string, value: number): boolean {
  const digits = quote.replace(/[^\d]/g, "");
  const candidates = [Math.round(value), Math.round(value * 100)].map(String);
  return candidates.some((c) => c !== "0" && digits.includes(c));
}

function withOneEntryPerField(validator: Validator<ExtractionDraft>): Validator<ExtractionDraft> {
  return {
    ...validator,
    validate(input) {
      const result = validator.validate(input);
      if (!result.ok) return result;
      const names = result.value.fields.map((f) => f.name);
      const missing = REQUIRED_FIELDS.map((f) => f.name).filter((n) => !names.includes(n));
      return missing.length > 0
        ? {
            ok: false,
            errors: missing.map(
              (n) => `fields: missing entry for "${n}" (use value null if absent)`,
            ),
          }
        : result;
    },
  };
}
