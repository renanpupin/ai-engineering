export type AutonomyLevel = "L0" | "L1" | "L2" | "L3";

export type HumanRole = "analyst" | "reviewer" | "admin" | "auditor";

/** Every decision is attributable to a human or to an explicit, versioned autonomy rule (invariant 1). */
export type Actor =
  | { readonly kind: "human"; readonly userId: string; readonly role: HumanRole }
  | { readonly kind: "autonomy_rule"; readonly ruleVersion: string; readonly level: AutonomyLevel };

export const human = (userId: string, role: HumanRole): Actor => ({ kind: "human", userId, role });

export const autonomyRule = (ruleVersion: string, level: AutonomyLevel): Actor => ({
  kind: "autonomy_rule",
  ruleVersion,
  level,
});
