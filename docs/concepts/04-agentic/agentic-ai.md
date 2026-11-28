# Agentic AI

> Systems where an LLM decides which steps to take and which tools to use to reach a goal.

## What it is

An agent is an LLM in a loop with tools, memory and a goal. Unlike a fixed pipeline (workflow), an agent chooses its next action based on what it observes. Real systems sit on a spectrum from deterministic **workflows** to autonomous **agents**.

## Why it matters

Agents handle tasks whose steps cannot be fully scripted in advance. The price is less predictability: more paths, more failure modes, more cost variance. Good agent engineering is about giving autonomy only where it pays off and bounding it everywhere.

## How it works

| Workflow | Agent |
|---|---|
| Steps fixed in code | Steps chosen by the model |
| Predictable cost and latency | Variable |
| Easy to test | Needs evals and limits |
| Use when the path is known | Use when the path depends on what is found |

Building blocks: model, instructions, tools, memory, planning, guardrails, limits, observability.

## In Lumen

- A hybrid: the overall case flow is a known workflow (extract → policy + risk → review); agents have autonomy *within* each step.
- Autonomy is bounded by step limits, budgets, tool allowlists and HITL (ADR-0011).

## Pitfalls and trade-offs

- Using an agent where a workflow would do.
- Unbounded loops and costs.
- No traces: impossible to debug why an agent did something.

## Related

**Specs:** agents.md, ADR-0006, ADR-0011

**See also:** [Multi-agent systems](multi-agent-systems.md), [Autonomy levels](autonomy-levels.md)
