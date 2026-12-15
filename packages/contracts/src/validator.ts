/**
 * Library-agnostic validator, so the application layer can validate model output without
 * depending on Zod directly (ADR-0003).
 */
export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly string[] };

export interface Validator<T> {
  readonly name: string;
  readonly jsonSchema: Record<string, unknown>;
  validate(input: unknown): ValidationResult<T>;
}
