export const OUTCOMES = ["approve", "reject", "refer"] as const;

export type Outcome = (typeof OUTCOMES)[number];

/** Outcomes that adversely affect the applicant and therefore always need a human (NFR-G03). */
export function isAdverse(outcome: Outcome): boolean {
  return outcome !== "approve";
}
