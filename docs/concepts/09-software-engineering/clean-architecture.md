# Clean Architecture

> Business rules at the center, frameworks and infrastructure at the edges, dependencies pointing inward.

## What it is

Clean Architecture organizes code in concentric layers: **domain** (entities and rules), **application** (use cases and ports), **infrastructure / interfaces** (adapters, frameworks, delivery). Inner layers never import outer ones; outer layers implement interfaces (ports) defined inside. It is closely related to Hexagonal Architecture (ports and adapters).

## Why it matters

AI tooling changes monthly. If business rules depend on a specific LLM SDK, vector DB or agent framework, every change is a rewrite. Keeping the core independent makes it testable without models and makes infrastructure replaceable.

## How it works

See the layer diagram and module map in [03-clean-architecture](../../architecture/03-clean-architecture.md). The rule is enforced twice: layers are separate pnpm packages with explicit dependencies, and dependency-cruiser checks imports in CI (ADR-0012).

## In Lumen

- `domain` has zero framework imports (NFR-M01); agents depend on ports, not vendors (ADR-0003).

## Pitfalls and trade-offs

- Ceremony without benefit: interfaces for things that will never change.
- Leaking framework types (ORM models, SDK responses) into the domain.

## Related

**Specs:** ADR-0003, NFR-M01

**See also:** [DDD](ddd.md), [SOLID](solid.md), [TDD](../05-quality/tdd.md)

**References:** Robert C. Martin, *Clean Architecture* (2017)
