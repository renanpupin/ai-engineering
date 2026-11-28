# Test-Driven Development (TDD)

> Write a failing test, make it pass with the simplest code, then refactor.

## What it is

TDD is a development cycle: **red** (write a test for the next small behavior; it fails), **green** (write the minimum code to pass), **refactor** (improve the design with tests as a safety net).

## Why it matters

It produces code that is testable by construction, documents behavior through tests, and keeps design simple. In AI systems it is how the **deterministic** parts — domain rules, escalation logic, budgets, guardrail chains — become rock solid, so evals can focus on the probabilistic parts.

## How it works

```ts
// covers: domain invariant 2
it("requires a human decision for a reject recommendation", () => {
  const kase = aCase({ recommendation: Outcome.Reject });

  expect(() => kase.decide({ actor: autonomyRule("L1@1.0") }))
    .toThrow(HumanApprovalRequired);
});
```

Written with Vitest. The Python ML code follows the same practice with pytest.

LLMs in unit tests are replaced by **fakes** implementing the `LLMProvider` port.

## In Lumen

- Domain and application layers are developed test-first, ≥ 90 % coverage (NFR-M02).
- Tests reference spec IDs for traceability.

## Pitfalls and trade-offs

- Testing LLM wording with exact-match assertions — that belongs in evals.
- Mocking so much that tests only verify the mocks.

## Related

**Specs:** NFR-M02, ADR-0002

**See also:** [Integration tests](integration-tests.md), [Evals](evals.md), [Clean Architecture](../09-software-engineering/clean-architecture.md)
