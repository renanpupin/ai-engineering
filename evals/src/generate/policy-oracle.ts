/**
 * Deterministic reading of the synthetic credit policy (data/policy/credit-policy-2026.1.md),
 * used to label evaluation cases with the outcome the policy requires. It covers the rules that
 * depend only on the application's figures; risk bands (5.2) depend on the model and are not used.
 */
export type Outcome = "approve" | "refer" | "reject";

export interface Financials {
  readonly annual_revenue: number;
  readonly ebitda: number;
  readonly total_debt: number;
  readonly cash: number;
  readonly monthly_operating_expenses: number;
  readonly monthly_debt_service: number;
  readonly years_in_business: number;
  readonly top_customer_share: number | null;
}

export interface OracleInput {
  readonly financials: Financials;
  readonly requested_amount: number;
  readonly sector: string;
}

export interface OracleResult {
  readonly outcome: Outcome;
  /** Policy sections behind the outcome, most severe first. */
  readonly sections: readonly string[];
}

const EXCLUDED = ["gambling", "weapons", "cryptocurrency", "speculative real estate"];
const SEVERITY: Record<Outcome, number> = { approve: 0, refer: 1, reject: 2 };

export function expectedOutcome({
  financials: f,
  requested_amount,
  sector,
}: OracleInput): OracleResult {
  const hits: { outcome: Outcome; section: string }[] = [];
  const add = (outcome: Outcome, section: string) => hits.push({ outcome, section });

  if (requested_amount < 10_000 || requested_amount > 500_000) add("refer", "1"); // 1: out of scope
  if (EXCLUDED.some((s) => sector.toLowerCase().includes(s))) add("reject", "3.2");
  if (f.years_in_business < 1) add("reject", "3.1");
  else if (f.years_in_business < 2) add(requested_amount <= 50_000 ? "refer" : "reject", "3.1");

  const dscr = f.ebitda / (f.monthly_debt_service * 12);
  if (dscr < 1.1) add("reject", "4.2");
  else if (dscr < 1.25) add("refer", "4.2");

  const leverage = f.ebitda > 0 ? f.total_debt / f.ebitda : Number.POSITIVE_INFINITY;
  if (leverage > 4.5) add("reject", "4.3");
  else if (leverage > 3.5) add("refer", "4.3"); // allowed only with collateral: a reviewer must check

  if (f.cash < f.monthly_operating_expenses) add("refer", "4.4");
  if (f.top_customer_share === null)
    add("refer", "4.5"); // missing data → refer
  else if (f.top_customer_share > 0.4) add("refer", "4.5");
  if (requested_amount > 0.3 * f.annual_revenue) add("reject", "6.1");

  if (hits.length === 0) return { outcome: "approve", sections: ["4.2", "4.3"] };
  const worst = Math.max(...hits.map((h) => SEVERITY[h.outcome]));
  const outcome =
    (Object.keys(SEVERITY) as Outcome[]).find((o) => SEVERITY[o] === worst) ?? "refer";
  return {
    outcome,
    sections: [
      ...new Set(
        hits.sort((a, b) => SEVERITY[b.outcome] - SEVERITY[a.outcome]).map((h) => h.section),
      ),
    ],
  };
}
