import type { AgentName, PlanDraft } from "@lumen/contracts";

/** Used when the model's plan is invalid: the workflow still runs, and the fallback is recorded. */
export const DEFAULT_PLAN: PlanDraft = {
  steps: [
    {
      id: "s1",
      agent: "document",
      task: "Extract the financial fields from the documents",
      depends_on: [],
    },
    { id: "s2", agent: "policy", task: "Find the applicable policy rules", depends_on: ["s1"] },
    { id: "s3", agent: "risk", task: "Score the risk with the approved model", depends_on: ["s1"] },
    {
      id: "s4",
      agent: "reviewer",
      task: "Synthesize and review the recommendation",
      depends_on: ["s2", "s3"],
    },
  ],
};

const REQUIRED: readonly AgentName[] = ["document", "policy", "risk", "reviewer"];

/**
 * Validates a plan before execution (FR-032): unique ids, known dependencies, no cycles, every
 * required agent exactly once, document first and reviewer after policy and risk.
 */
export function validatePlan(plan: PlanDraft): string[] {
  const errors: string[] = [];
  const ids = new Set(plan.steps.map((s) => s.id));
  if (ids.size !== plan.steps.length) errors.push("step ids must be unique");
  for (const agent of REQUIRED) {
    const count = plan.steps.filter((s) => s.agent === agent).length;
    if (count !== 1) errors.push(`agent "${agent}" must appear exactly once (found ${count})`);
  }
  for (const step of plan.steps) {
    for (const dep of step.depends_on) {
      if (!ids.has(dep)) errors.push(`step ${step.id} depends on unknown step ${dep}`);
    }
  }
  if (errors.length > 0) return errors;

  const byAgent = new Map(plan.steps.map((s) => [s.agent, s]));
  const dependsOn = (step: string, agent: AgentName): boolean => {
    const target = byAgent.get(agent)?.id;
    const seen = new Set<string>();
    const visit = (id: string): boolean => {
      if (id === target) return true;
      if (seen.has(id)) return false;
      seen.add(id);
      return (plan.steps.find((s) => s.id === id)?.depends_on ?? []).some(visit);
    };
    return (plan.steps.find((s) => s.id === step)?.depends_on ?? []).some(visit);
  };
  if (levels(plan) === null) return ["plan has a dependency cycle"];
  const id = (agent: AgentName) => byAgent.get(agent)?.id ?? "";
  if (!dependsOn(id("policy"), "document")) errors.push("policy must depend on document");
  if (!dependsOn(id("risk"), "document")) errors.push("risk must depend on document");
  if (!dependsOn(id("reviewer"), "policy") || !dependsOn(id("reviewer"), "risk")) {
    errors.push("reviewer must depend on policy and risk");
  }
  return errors;
}

/** Groups steps into levels that can run in parallel; null when there is a cycle. */
export function levels(plan: PlanDraft): PlanDraft["steps"][] | null {
  const done = new Set<string>();
  const remaining = [...plan.steps];
  const result: PlanDraft["steps"][] = [];
  while (remaining.length > 0) {
    const ready = remaining.filter((s) => s.depends_on.every((d) => done.has(d)));
    if (ready.length === 0) return null;
    result.push(ready);
    for (const s of ready) {
      done.add(s.id);
      remaining.splice(remaining.indexOf(s), 1);
    }
  }
  return result;
}
