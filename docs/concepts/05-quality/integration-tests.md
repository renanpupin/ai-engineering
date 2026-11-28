# Integration Tests

> Testing components together with their real dependencies — databases, queues, model servers.

## What it is

Integration tests verify that adapters work against the real thing: SQL repositories against PostgreSQL, the vector store against pgvector, the MCP client against a running MCP server. They typically use containers started for the test (e.g. Testcontainers).

## Why it matters

Unit tests with fakes cannot catch wrong SQL, serialization issues, timeouts or configuration errors. Integration tests catch them before production.

## How it works

Scope each test to one adapter and one real dependency. Use small fixed datasets. Hosted LLM calls are **not** part of integration tests; they belong to evals.

## In Lumen

- Every adapter in `infrastructure/` has integration tests against containerized dependencies.
- Run in CI on every pull request.

## Pitfalls and trade-offs

- Slow, flaky suites from shared state between tests.
- Testing through the whole system when one adapter is enough.

## Related

**Specs:** NFR-M02

**See also:** [Contract tests](contract-tests.md), [TDD](tdd.md)
