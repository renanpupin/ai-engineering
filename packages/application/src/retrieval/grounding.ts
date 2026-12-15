import type { PolicyAnswerDraft, Validator } from "@lumen/contracts";

/**
 * Output guardrail for grounding (docs/concepts/03-retrieval/citations-and-grounding.md):
 * a covered answer must cite at least one section, and only sections that were in the context.
 * Composed with the contract validator so the repair loop can fix violations.
 */
export function withGroundingCheck(
  validator: Validator<PolicyAnswerDraft>,
  allowedSectionIds: ReadonlySet<string>,
): Validator<PolicyAnswerDraft> {
  return {
    name: validator.name,
    jsonSchema: validator.jsonSchema,
    validate(input) {
      const result = validator.validate(input);
      if (!result.ok) return result;
      const draft = result.value;
      const errors: string[] = [];
      if (draft.covered && draft.cited_sections.length === 0) {
        errors.push("cited_sections: a covered answer must cite at least one section");
      }
      const unknown = draft.cited_sections.filter((id) => !allowedSectionIds.has(id));
      if (unknown.length > 0) {
        errors.push(
          `cited_sections: ${unknown.join(", ")} not in the provided sections (${[...allowedSectionIds].join(", ")})`,
        );
      }
      return errors.length > 0 ? { ok: false, errors } : result;
    },
  };
}
