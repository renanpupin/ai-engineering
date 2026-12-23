// covers: FR-051, security-governance.md §5
import { describe, expect, it } from "vitest";
import { can, canReadCase, type Permission, permissionsOf, ROLES } from "../../src";

describe("access control matrix", () => {
  it.each<[string, Permission, boolean]>([
    ["analyst", "case:submit", true],
    ["analyst", "case:decide", false],
    ["analyst", "audit:read", false],
    ["reviewer", "case:decide", true],
    ["reviewer", "case:submit", false],
    ["admin", "case:decide", false],
    ["admin", "config:manage", true],
    ["auditor", "audit:read", true],
    ["auditor", "policy:ask", false],
  ])("%s / %s → %s", (role, permission, expected) => {
    expect(can(role as (typeof ROLES)[number], permission)).toBe(expected);
  });

  it("only reviewers decide cases (segregation of duties)", () => {
    expect(ROLES.filter((r) => permissionsOf(r).includes("case:decide"))).toEqual(["reviewer"]);
  });

  it("analysts read only their own cases; other roles read all", () => {
    const ana = { userId: "ana", role: "analyst" as const };
    expect(canReadCase(ana, "ana")).toBe(true);
    expect(canReadCase(ana, "bob")).toBe(false);
    expect(canReadCase(ana, null)).toBe(false);
    expect(canReadCase({ userId: "rita", role: "reviewer" }, "bob")).toBe(true);
    expect(canReadCase({ userId: "olga", role: "auditor" }, null)).toBe(true);
  });
});
