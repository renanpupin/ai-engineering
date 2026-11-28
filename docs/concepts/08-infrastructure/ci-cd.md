# CI/CD

> Automated pipelines that build, test, evaluate and deploy every change.

## What it is

**Continuous Integration** builds and tests every change; **Continuous Delivery/Deployment** releases validated changes automatically through environments.

## Why it matters

Frequent, small, automatically verified changes are safer than big releases. For AI systems, CI must include **eval gates**, because tests alone cannot detect quality regressions.

## How it works

Pipeline: lint/types → architecture rules → unit/integration → contracts → security scans → evals (when AI artifacts change) → build/sign images → staging → canary → production, with automatic rollback. See [07-llmops-quality](../../architecture/07-llmops-quality.md) and [10-deployment](../../architecture/10-deployment.md).

## In Lumen

- GitHub Actions with blocking quality and eval gates.

## Pitfalls and trade-offs

- Running expensive evals on every commit; run them when relevant artifacts change.

## Related

**Specs:** evals.md, NFR-M03, NFR-SEC05

**See also:** [Regression testing](../05-quality/regression-testing.md), [Infrastructure as Code](infrastructure-as-code.md)
