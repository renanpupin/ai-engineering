# Reasoning Models

> Models that spend extra compute thinking before answering — better on hard problems, slower and pricier.

## What it is

Reasoning models are trained to produce an internal chain of reasoning (sometimes hidden, sometimes summarized) before the final answer. Many expose a control for reasoning effort or a thinking-token budget.

## Why it matters

They significantly improve multi-step reasoning, math, planning and careful grading. But reasoning tokens are billed and add latency, so using them everywhere wastes money. They are a tool to route to, not a default.

## How it works

| Use a reasoning tier when | Prefer a standard tier when |
|---|---|
| The task needs multi-step logic or planning | The task is extraction, classification or formatting |
| Errors are expensive (grading, adverse decisions) | Latency matters more than depth |
| Evals show a clear quality gap | Evals show parity |

## In Lumen

- The Reviewer agent (AI judge) may use the `reasoning` tier; most other steps use `small` or `mid`.
- Routing to the reasoning tier is decided by evals and cost per case (ADR-0004).

## Pitfalls and trade-offs

- Asking a reasoning model to also "think step by step" adds tokens without benefit.
- Hidden reasoning cannot be audited; log the final rationale and evidence, not just the answer.

## Related

**Specs:** ADR-0004, AG-05, NFR-C04

**See also:** [Chain-of-Thought](../02-prompt-and-context/chain-of-thought.md), [Model routing](../08-infrastructure/model-routing.md)
