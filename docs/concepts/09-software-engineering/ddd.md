# Domain-Driven Design (DDD)

> Modeling software around the business domain, its language and its boundaries.

## What it is

DDD aligns code with the business. Strategic patterns: **ubiquitous language** (one vocabulary shared by experts and code) and **bounded contexts** (areas with their own model). Tactical patterns: **entities**, **value objects**, **aggregates** (consistency boundaries), **domain events**, **repositories**.

## Why it matters

In AI systems the domain rules (when a decision needs a human, what counts as a valid citation) are the safety properties. Modeling them explicitly in the domain makes them visible, testable and hard to bypass.

## How it works

Lumen's bounded contexts — Intake, Policy, Risk, Decisioning, Governance — and its ubiquitous language are defined in `specs/domain-model.md`. `Case` is the aggregate root for decisioning; its state machine enforces valid transitions.

## In Lumen

- Domain invariants (e.g. no adverse decision without a human) live in domain code and are covered by TDD tests.

## Pitfalls and trade-offs

- Anemic models: entities as data bags with rules scattered in services.
- Different words for the same concept across code, prompts and docs.

## Related

**Specs:** domain-model.md

**See also:** [Clean Architecture](clean-architecture.md)

**References:** Eric Evans, *Domain-Driven Design* (2003)
