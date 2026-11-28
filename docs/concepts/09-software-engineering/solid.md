# SOLID

> Five design principles for code that is easy to change.

## What it is

- **S**ingle Responsibility: one reason to change per module.
- **O**pen/Closed: extend behavior without modifying existing code.
- **L**iskov Substitution: implementations are interchangeable behind an interface.
- **I**nterface Segregation: small, focused interfaces.
- **D**ependency Inversion: depend on abstractions, not concretions.

## Why it matters

These principles are what make swapping an LLM provider, adding a guardrail or adding an agent a local change.

## How it works

| Principle | Example in Lumen |
|---|---|
| SRP | Each agent has one role; each guardrail one check |
| OCP | New guardrail = new class in the chain |
| LSP | Any `LLMProvider` adapter (or `FakeLLM`) works in any agent |
| ISP | `LLMProvider`, `ToolGateway`, `VectorStore` are separate ports |
| DIP | Use cases receive ports via constructor injection |

## In Lumen

- Applied across `application/ports` and `infrastructure` adapters.

## Pitfalls and trade-offs

- Applying principles dogmatically to tiny scripts.

## Related

**Specs:** ADR-0003

**See also:** [Clean Architecture](clean-architecture.md), [Design patterns](design-patterns.md)
