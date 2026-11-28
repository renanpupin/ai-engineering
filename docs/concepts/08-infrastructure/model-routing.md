# Model Routing

> Sending each request to the cheapest model that meets its quality bar, with fallbacks.

## What it is

A router chooses a model per request based on task type, difficulty, cost and availability. Strategies: **static** (by task), **cascade** (try small, escalate on low confidence), **classifier-based** (predict difficulty), plus **fallback chains** for outages.

## Why it matters

Model prices differ by orders of magnitude. Most requests do not need the biggest model. Routing is usually the largest single cost lever — and a reliability lever thanks to fallbacks.

## How it works

```mermaid
flowchart LR
    R["Request + task tier"] --> RT{"Router"}
    RT -->|small| S["Small model"]
    RT -->|mid| M["Mid model"]
    RT -->|reasoning| X["Reasoning model"]
    S -. error / low confidence .-> M
    M -. provider down .-> FB["Fallback provider"]
```

## In Lumen

- Agents request logical tiers; `config/models.yaml` maps tiers to models; changes are validated by evals (ADR-0004).
- Routing mix (M-C05) and fallback rate (M-O05) are monitored.

## Pitfalls and trade-offs

- Routing changes without eval validation.
- Fallback models with different behavior that silently break formats — evaluate fallbacks too.

## Related

**Specs:** ADR-0004, NFR-C04, NFR-R03

**See also:** [Cost control](../06-operations/cost-control.md), [Reasoning models](../01-llm-fundamentals/reasoning-models.md)
