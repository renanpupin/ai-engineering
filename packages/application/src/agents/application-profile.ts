import type { CaseSubmission, ExtractionResult } from "@lumen/contracts";
import { fieldValues } from "./extracted-fields";

const pct = (v: number) => `${(v * 100).toFixed(1)} %`;
const eur = (v: number) => `EUR ${Math.round(v).toLocaleString("en-US")}`;

/**
 * Deterministic summary of an application with the ratios the policy uses. Computed in code,
 * not by a model, so the figures the agents reason over are exact.
 */
export function applicationProfile(
  submission: CaseSubmission,
  extraction?: ExtractionResult,
): string {
  const lines = [
    `Business: ${submission.applicant.business_name} (${submission.applicant.sector}, ${submission.applicant.country})`,
    `Requested: ${eur(submission.requested_amount)} over ${submission.term_months} months. Purpose: ${submission.purpose}`,
  ];
  if (!extraction) return lines.join("\n");

  const v = fieldValues(extraction);
  const ratio = (a?: number, b?: number) =>
    a !== undefined && b !== undefined && b > 0 ? a / b : undefined;
  const dscr = ratio(
    v.ebitda,
    v.monthly_debt_service !== undefined ? v.monthly_debt_service * 12 : undefined,
  );
  const leverage = ratio(v.total_debt, v.ebitda);
  const liquidity = ratio(v.cash, v.monthly_operating_expenses);
  const amountShare = ratio(submission.requested_amount, v.annual_revenue);
  const show = (label: string, value: number | undefined, format: (n: number) => string) =>
    `${label}: ${value === undefined ? "unknown (missing data)" : format(value)}`;

  lines.push(
    show("Years in business", v.years_in_business, (n) => `${n}`),
    show("Debt service coverage ratio (DSCR)", dscr, (n) => n.toFixed(2)),
    show("Leverage (total debt / EBITDA)", leverage, (n) => n.toFixed(2)),
    show("Liquidity (months of operating expenses in cash)", liquidity, (n) => n.toFixed(2)),
    show("Largest customer share of revenue", v.top_customer_share, pct),
    show("Requested amount / annual revenue", amountShare, pct),
  );
  return lines.join("\n");
}
