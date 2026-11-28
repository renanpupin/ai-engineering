# Contract Tests

> Verifying that producers and consumers agree on the shape and meaning of what they exchange.

## What it is

A contract test checks an interface agreement: the API returns what clients expect, an MCP tool accepts and returns its declared schema, an agent's output matches what the Orchestrator consumes. Consumer-driven contracts let consumers state expectations that producers must satisfy.

## Why it matters

In a multi-agent system there are many interfaces between components that evolve independently. Contract tests catch breaking changes at the boundary, where they are cheapest to fix.

## How it works

- **Schema contracts**: Zod schemas generate JSON Schema, which is committed; CI fails on breaking changes.
- **Cross-language contracts**: the Python `lumen-risk` server and the TypeScript agents are both tested against the same JSON Schema (ADR-0012).
- **Tool contracts**: each MCP tool is called with valid and invalid inputs; outputs and typed errors are checked.
- **API contracts**: OpenAPI spec compared against the previous version.

## In Lumen

- Contracts defined in `specs/contracts/`; enforced in CI (02-containers, 07-llmops-quality).
- Breaking contract changes require a major version and an ADR.

## Pitfalls and trade-offs

- Contracts that check shape but not semantics (units, ranges).
- Forgetting that tool descriptions are part of the contract — the model reads them.

## Related

**Specs:** contracts/README.md

**See also:** [Structured outputs](../01-llm-fundamentals/structured-outputs.md), [MCP](../04-agentic/mcp.md)
