import type { HumanRole } from "../decisioning/actor";

/** What a person may do through the API (security-governance.md §5, FR-051). */
export type Permission =
  | "case:submit"
  | "case:read"
  | "case:read_all"
  | "case:decide"
  | "policy:ask"
  | "config:manage"
  | "autonomy:manage"
  | "audit:read";

/**
 * The permission matrix. Analysts read only the cases they submitted (`case:read`); reviewers,
 * admins and auditors read all cases. Only reviewers decide. Agents never act through these roles:
 * they use a service identity with tool scopes (config/tools.yaml).
 */
const MATRIX: Readonly<Record<HumanRole, readonly Permission[]>> = {
  analyst: ["case:submit", "case:read", "policy:ask"],
  reviewer: ["case:read", "case:read_all", "case:decide", "policy:ask"],
  admin: [
    "case:read",
    "case:read_all",
    "policy:ask",
    "config:manage",
    "autonomy:manage",
    "audit:read",
  ],
  auditor: ["case:read", "case:read_all", "audit:read"],
};

export const ROLES = Object.keys(MATRIX) as readonly HumanRole[];

export function can(role: HumanRole, permission: Permission): boolean {
  return MATRIX[role].includes(permission);
}

export function permissionsOf(role: HumanRole): readonly Permission[] {
  return MATRIX[role];
}

/** Read access to one case: anyone with `case:read_all`, or the analyst who submitted it. */
export function canReadCase(
  principal: { readonly userId: string; readonly role: HumanRole },
  submittedBy: string | null,
): boolean {
  if (can(principal.role, "case:read_all")) return true;
  return can(principal.role, "case:read") && submittedBy === principal.userId;
}
