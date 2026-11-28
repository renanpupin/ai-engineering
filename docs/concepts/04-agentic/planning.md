# Planning

> Decomposing a goal into explicit steps before acting, and re-planning when reality differs.

## What it is

Planning makes an agent produce an explicit plan — ordered steps, the agent or tool for each, dependencies — before execution. Patterns include **plan-and-execute**, hierarchical planning and re-planning on failure.

## Why it matters

An explicit plan is inspectable, testable and auditable. It reduces wandering loops, enables parallelism of independent steps, and gives a natural place to enforce budgets.

## How it works

```json
{"steps": [
  {"id": 1, "agent": "document", "task": "extract required fields"},
  {"id": 2, "agent": "policy",   "task": "find applicable rules", "depends_on": [1]},
  {"id": 3, "agent": "risk",     "task": "score and explain",     "depends_on": [1]},
  {"id": 4, "agent": "reviewer", "task": "review draft",          "depends_on": [2, 3]}
]}
```

The plan is validated (known agents, no cycles, within budget) before execution.

## In Lumen

- The Orchestrator stores the plan with the case (FR-032).
- An invalid plan escalates instead of executing.

## Pitfalls and trade-offs

- Plans that are never checked against what actually happened.
- Over-planning simple tasks.

## Related

**Specs:** FR-032, AG-01

**See also:** [ReAct](../02-prompt-and-context/react.md), [Multi-agent systems](multi-agent-systems.md)
