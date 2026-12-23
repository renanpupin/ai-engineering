import type { ExtractedField } from "@lumen/contracts";

/** Values match within 1 % (amounts) or 0.01 absolute (shares, years). */
export function sameValue(actual: number, expected: number): boolean {
  const tolerance = Math.max(Math.abs(expected) * 0.01, 0.01);
  return Math.abs(actual - expected) <= tolerance;
}

export interface FieldOutcome {
  readonly name: string;
  readonly expected: number | null;
  readonly actual: number | null;
  readonly status: ExtractedField["status"];
  readonly correct: boolean;
  /** A value that is not in the source, accepted as reliable (status "ok"): M-Q06. */
  readonly hallucinated: boolean;
}

export function compareField(field: ExtractedField, expected: number | null): FieldOutcome {
  const actual = typeof field.value === "number" ? field.value : null;
  const correct =
    expected === null
      ? actual === null || field.status !== "ok"
      : actual !== null && sameValue(actual, expected);
  const hallucinated =
    field.status === "ok" && actual !== null && (expected === null || !sameValue(actual, expected));
  return { name: field.name, expected, actual, status: field.status, correct, hallucinated };
}
