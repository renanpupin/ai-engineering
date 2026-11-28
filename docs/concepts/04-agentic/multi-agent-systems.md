# Multi-Agent Systems

> Several specialized agents coordinated to solve a task, each with a focused role, context and toolset.

## What it is

A multi-agent system splits work across agents with distinct responsibilities. Common topologies: **orchestrator–workers** (a coordinator delegates to specialists), **pipeline** (sequential hand-offs), **evaluator–optimizer** (one generates, another critiques), and peer-to-peer collaboration.

## Why it matters

Specialization keeps each agent's prompt, context and tools small, which improves quality and makes each part testable on its own. It also allows parallelism and different models per role. The cost is coordination overhead and more tokens.

## How it works

```mermaid
flowchart TB
    O["Orchestrator"] --> D["Document"]
    O --> P["Policy"]
    O --> R["Risk"]
    O --> J["Reviewer"]
    J -- revise / escalate --> O
```

Agents communicate through **typed messages** (contracts), not free text.

## In Lumen

- Orchestrator–workers topology with an evaluator (Reviewer) loop (AG-01..AG-05).
- Policy and Risk agents run in parallel after extraction.
- Each agent has its own eval suite, so regressions are localized.

## Pitfalls and trade-offs

- Too many agents for a simple task: more latency and cost, no quality gain.
- Agents passing full transcripts to each other (context explosion).
- No single owner of the final outcome.

## Related

**Specs:** agents.md, FR-032

**See also:** [Planning](planning.md), [Memory](memory.md), [LLM-as-a-judge](../05-quality/llm-as-a-judge.md)
