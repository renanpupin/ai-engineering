# Design Patterns

> Named, reusable solutions to recurring design problems.

## What it is

Design patterns are proven structures for common problems: creating objects, composing behavior, handling variation. Using them by name makes designs faster to communicate and review.

## Why it matters

AI systems repeat the same problems — swapping providers, layering checks, adding cross-cutting concerns like retries and tracing. Patterns solve them cleanly.

## How it works

| Pattern | Problem | In Lumen |
|---|---|---|
| Adapter | Different vendor APIs | LLM and vector store adapters |
| Strategy | Interchangeable algorithms | Model routing, chunking, reranking |
| Chain of Responsibility | Ordered checks that may stop the flow | Guardrails |
| Decorator | Add behavior without changing a class | Retry, cache, tracing around `LLMProvider` |
| Repository | Domain-oriented persistence | Cases, audit events |
| Factory | Build objects from configuration | Agents and providers |
| State | Explicit lifecycle transitions | Case lifecycle |

## In Lumen

- Listed in [03-clean-architecture](../../architecture/03-clean-architecture.md).

## Pitfalls and trade-offs

- Using a pattern because it exists, not because the problem is there.

## Related

**Specs:** ADR-0003

**See also:** [SOLID](solid.md), [Guardrails](../07-security-governance/guardrails.md)

**References:** Gamma et al., *Design Patterns* (1994)
