// covers: FR-032 (plan validation), AG-01
import type { PlanDraft } from "@lumen/contracts";
import { describe, expect, it } from "vitest";
import { DEFAULT_PLAN, levels, validatePlan } from "../../src";

const withSteps = (steps: PlanDraft["steps"]): PlanDraft => ({ steps });

describe("validatePlan", () => {
  it("accepts the default plan", () => {
    expect(validatePlan(DEFAULT_PLAN)).toEqual([]);
  });

  it("rejects a plan without the risk agent", () => {
    const plan = withSteps(DEFAULT_PLAN.steps.filter((s) => s.agent !== "risk"));

    expect(validatePlan(plan)).toContain('agent "risk" must appear exactly once (found 0)');
  });

  it("rejects unknown dependencies and cycles", () => {
    const unknown = withSteps(
      DEFAULT_PLAN.steps.map((s) => (s.id === "s2" ? { ...s, depends_on: ["s9"] } : s)),
    );
    const cycle = withSteps(
      DEFAULT_PLAN.steps.map((s) => (s.id === "s1" ? { ...s, depends_on: ["s4"] } : s)),
    );

    expect(validatePlan(unknown)).toContain("step s2 depends on unknown step s9");
    expect(validatePlan(cycle)).toEqual(["plan has a dependency cycle"]);
  });

  it("rejects a reviewer that does not wait for risk", () => {
    const plan = withSteps(
      DEFAULT_PLAN.steps.map((s) => (s.agent === "reviewer" ? { ...s, depends_on: ["s2"] } : s)),
    );

    expect(validatePlan(plan)).toContain("reviewer must depend on policy and risk");
  });
});

describe("levels", () => {
  it("runs policy and risk in parallel after the document step", () => {
    expect(levels(DEFAULT_PLAN)?.map((level) => level.map((s) => s.agent))).toEqual([
      ["document"],
      ["policy", "risk"],
      ["reviewer"],
    ]);
  });
});
