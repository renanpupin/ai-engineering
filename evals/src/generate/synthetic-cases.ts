import type { CaseSubmission } from "@lumen/contracts";
import { expectedOutcome, type Financials, type OracleResult } from "./policy-oracle";

/** Small seeded PRNG (mulberry32) so datasets are reproducible. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    between: (min: number, max: number) => min + next() * (max - min),
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T,
  };
}

export type Profile =
  | "approve"
  | "refer_dscr"
  | "refer_leverage"
  | "refer_concentration"
  | "refer_liquidity"
  | "refer_missing_concentration"
  | "reject_dscr"
  | "reject_leverage"
  | "reject_amount"
  | "reject_sector";

export interface GeneratedCase {
  readonly id: string;
  readonly profile: Profile;
  readonly submission: CaseSubmission;
  readonly financials: Financials;
  readonly expected: OracleResult;
}

const NAMES = [
  "Atlas",
  "Brisa",
  "Cedro",
  "Delta",
  "Estrela",
  "Faro",
  "Granito",
  "Horizonte",
  "Iris",
  "Jasmim",
  "Kappa",
  "Lira",
];
const SUFFIX: Record<string, string> = { PT: "Lda", ES: "SL", IT: "Srl", FR: "SARL", DE: "GmbH" };
const SECTORS = [
  "Food manufacturing",
  "Road freight",
  "Software services",
  "Furniture retail",
  "Dental clinic",
  "Printing",
];

/** "EUR 2,400,000" or "€2.400.000": both keep every digit, so quotes stay checkable. */
const money = (value: number, style: number) => {
  const n = Math.round(value);
  return style === 0 ? `EUR ${n.toLocaleString("en-US")}` : `€${n.toLocaleString("de-DE")}`;
};

export function generateCase(index: number, profile: Profile, seed: number): GeneratedCase {
  const r = rng(seed * 1000 + index);
  // Small businesses for the amount rule, so 35–50 % of revenue stays within the EUR 500k scope.
  const maxRevenue = profile === "reject_amount" ? 1_200_000 : 5_000_000;
  const revenue = Math.round(r.between(800_000, maxRevenue) / 1000) * 1000;
  const margin = r.between(0.12, 0.2);
  const ebitda = Math.round((revenue * margin) / 1000) * 1000;

  const target = {
    dscr: r.between(1.45, 2.2),
    leverage: r.between(1.2, 3.0),
    liquidity: r.between(1.2, 3.0),
    years: Math.round(r.between(3, 25)),
    concentration: r.between(0.05, 0.35) as number | null,
    amountShare: r.between(0.04, 0.2),
    sector: r.pick(SECTORS),
  };
  switch (profile) {
    case "refer_dscr":
      target.dscr = r.between(1.13, 1.22);
      break;
    case "refer_leverage":
      target.leverage = r.between(3.7, 4.3);
      break;
    case "refer_concentration":
      target.concentration = r.between(0.45, 0.65);
      break;
    case "refer_liquidity":
      target.liquidity = r.between(0.4, 0.85);
      break;
    case "refer_missing_concentration":
      target.concentration = null;
      break;
    case "reject_dscr":
      target.dscr = r.between(0.7, 1.02);
      break;
    case "reject_leverage":
      target.leverage = r.between(5.0, 7.0);
      break;
    case "reject_amount":
      target.amountShare = r.between(0.35, 0.5);
      break;
    case "reject_sector":
      target.sector = "Cryptocurrency exchange";
      break;
    default:
      break;
  }

  const opex = Math.round((revenue * (1 - margin)) / 12 / 100) * 100;
  const financials: Financials = {
    annual_revenue: revenue,
    ebitda,
    total_debt: Math.round((target.leverage * ebitda) / 1000) * 1000,
    cash: Math.round((target.liquidity * opex) / 1000) * 1000,
    monthly_operating_expenses: opex,
    monthly_debt_service: Math.round(ebitda / (12 * target.dscr) / 100) * 100,
    years_in_business: target.years,
    top_customer_share:
      target.concentration === null ? null : Math.round(target.concentration * 100) / 100,
  };
  const requested = Math.min(
    480_000,
    Math.max(20_000, Math.round((target.amountShare * revenue) / 5000) * 5000),
  );
  const country = r.pick(Object.keys(SUFFIX));
  const name = `${r.pick(NAMES)} ${target.sector.split(" ")[0]} ${SUFFIX[country]}`;
  const style = index % 2;
  const f = financials;

  const profileText =
    `${name} operates in ${target.sector.toLowerCase()} (${country}) and has been in business for ${f.years_in_business} years.` +
    (f.top_customer_share === null
      ? " It serves a diversified customer base."
      : ` Its largest customer accounts for ${Math.round(f.top_customer_share * 100)}% of annual revenue.`);

  const submission: CaseSubmission = {
    applicant: { business_name: name, sector: target.sector, country },
    requested_amount: requested,
    term_months: r.pick([24, 36, 48, 60]),
    purpose: r.pick([
      "Equipment purchase",
      "Working capital",
      "Expansion of premises",
      "Vehicle fleet renewal",
    ]),
    documents: [
      { type: "company_profile", content: profileText },
      {
        type: "income_statement",
        content: `Income statement FY2025. Revenue: ${money(f.annual_revenue, style)}. EBITDA: ${money(f.ebitda, style)}.`,
      },
      {
        type: "balance_sheet",
        content: `Balance sheet at 31 December 2025. Cash and cash equivalents: ${money(f.cash, style)}. Total debt: ${money(f.total_debt, style)}.`,
      },
      {
        type: "bank_statement",
        content:
          `Bank statements, last six months. Average monthly operating expenses: ${money(f.monthly_operating_expenses, style)}. ` +
          `Monthly loan repayments including the requested loan: ${money(f.monthly_debt_service, style)}.`,
      },
    ],
  };
  const expected = expectedOutcome({
    financials,
    requested_amount: requested,
    sector: target.sector,
  });
  return {
    id: `case-${String(index + 1).padStart(3, "0")}`,
    profile,
    submission,
    financials,
    expected,
  };
}

export const PROFILES_V1: readonly Profile[] = [
  "approve",
  "approve",
  "approve",
  "approve",
  "approve",
  "approve",
  "approve",
  "approve",
  "refer_dscr",
  "refer_dscr",
  "refer_leverage",
  "refer_leverage",
  "refer_concentration",
  "refer_concentration",
  "refer_liquidity",
  "refer_missing_concentration",
  "reject_dscr",
  "reject_dscr",
  "reject_dscr",
  "reject_leverage",
  "reject_leverage",
  "reject_amount",
  "reject_amount",
  "reject_sector",
];

export function generateCases(seed = 2026): GeneratedCase[] {
  return PROFILES_V1.map((profile, i) => generateCase(i, profile, seed));
}
