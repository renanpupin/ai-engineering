import type { ExtractedField, ExtractionResult } from "@lumen/contracts";

/** Fields the Document agent extracts: exactly the risk model's raw features (FR-031, FR-021). */
export const REQUIRED_FIELDS = [
  { name: "annual_revenue", description: "Total revenue of the last fiscal year" },
  { name: "ebitda", description: "EBITDA (operating cash flow) of the last fiscal year" },
  { name: "total_debt", description: "Total financial debt on the latest balance sheet" },
  { name: "cash", description: "Cash and cash equivalents on the latest balance sheet" },
  { name: "monthly_operating_expenses", description: "Average monthly operating expenses" },
  {
    name: "monthly_debt_service",
    description: "Monthly loan repayments, including the requested loan",
  },
  { name: "years_in_business", description: "Years the business has been operating" },
  { name: "top_customer_share", description: "Share of revenue from the largest customer, 0 to 1" },
] as const;

export type FieldName = (typeof REQUIRED_FIELDS)[number]["name"];

/** Values that are usable (ok or low confidence); missing fields are absent. */
export function fieldValues(extraction: ExtractionResult): Partial<Record<FieldName, number>> {
  const values: Partial<Record<FieldName, number>> = {};
  for (const field of extraction.fields) {
    if (field.status !== "missing" && typeof field.value === "number") {
      values[field.name as FieldName] = field.value;
    }
  }
  return values;
}

export function missingFields(extraction: ExtractionResult): string[] {
  return extraction.fields.filter((f: ExtractedField) => f.status !== "ok").map((f) => f.name);
}
