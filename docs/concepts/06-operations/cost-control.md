# Cost Control

> Keeping inference spend predictable and proportional to value.

## What it is

Cost control is the set of design and operational practices that bound and reduce LLM spend: budgets, routing, caching, prompt efficiency and measurement.

## Why it matters

LLM costs scale with usage and with agent loops, and can grow superlinearly when agents misbehave. Unit economics (cost per case) must be known and stable for an AI product to be viable.

## How it works

| Lever | Effect |
|---|---|
| Measure per request, agent and model | Know where money goes |
| Token budgets and step limits | Hard ceiling per request |
| Model routing | Cheapest model that passes evals |
| Semantic and prompt caching | Avoid recomputation |
| Context engineering | Fewer, better input tokens |
| Output limits and concise formats | Fewer output tokens (the expensive ones) |
| Batching | Cheaper offline workloads |

## In Lumen

- Targets: ≤ US$ 0.05 per application, ≤ US$ 0.005 per question (NFR-C01, NFR-C02).
- Cost anomaly alert at +30 % vs. 7-day baseline.

## Pitfalls and trade-offs

- Optimizing cost without re-running quality evals.
- Ignoring the cost of evals and judges themselves.

## Related

**Specs:** NFR-C01–NFR-C05, M-C01–M-C05

**See also:** [Model routing](../08-infrastructure/model-routing.md), [Semantic caching](../08-infrastructure/semantic-caching.md), [Tokens](../01-llm-fundamentals/tokens.md)
