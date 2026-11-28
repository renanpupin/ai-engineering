# LLMOps

> Operating LLM applications: prompts, models, evals, tracing, cost and safety as one lifecycle.

## What it is

LLMOps adapts MLOps to applications built on foundation models. You rarely train the model; instead you manage **prompts, context pipelines, model selection, evals, guardrails, traces and cost**.

## Why it matters

LLM behavior changes with every prompt, model version and retrieved document. LLMOps provides the version control, measurement and release discipline to change these safely and often.

## How it works

Lifecycle: **design prompt/context → evaluate offline → review → canary → monitor online → collect feedback → update datasets**. See [07-llmops-quality](../../architecture/07-llmops-quality.md).

## In Lumen

- Versioned prompts, eval gates in CI, canary rollouts, tracing with cost and quality scores.

## Pitfalls and trade-offs

- Treating prompts as config that anyone can edit in production without evals.

## Related

**Specs:** FR-002, evals.md, ADR-0010

**See also:** [Prompt management](prompt-management.md), [Tracing](tracing.md), [Cost control](cost-control.md)
