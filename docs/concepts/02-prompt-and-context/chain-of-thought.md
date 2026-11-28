# Chain-of-Thought (CoT)

> Asking the model to reason step by step before answering, which improves multi-step tasks.

## What it is

Chain-of-Thought prompting elicits intermediate reasoning steps ("first compute…, then compare…") before the final answer. It can be zero-shot ("think step by step") or few-shot (examples with reasoning).

## Why it matters

Multi-step problems — applying several policy rules, comparing ratios to thresholds — are more accurate when the model reasons explicitly. The reasoning also gives reviewers and judges something to check.

## How it works

Keep reasoning and answer separate so the answer remains machine-readable:

```text
Think through each applicable rule inside <reasoning>.
Then return the PolicyFindings JSON inside <answer>.
```

With reasoning models, prefer the built-in reasoning controls over manual CoT instructions.

## In Lumen

- The Policy agent reasons over each candidate rule before returning findings (AG-03).
- The reasoning is stored in the trace; only the structured answer flows to the next agent.

## Pitfalls and trade-offs

- Reasoning can be plausible and wrong; verify conclusions against citations and numbers.
- Adds output tokens (cost and latency); use where evals show a gain.
- Do not show raw reasoning to end users as if it were a justification.

## Related

**Specs:** AG-03, M-Q03

**See also:** [ReAct](react.md), [Reasoning models](../01-llm-fundamentals/reasoning-models.md)

**References:** Wei et al., *Chain-of-Thought Prompting Elicits Reasoning in Large Language Models* (2022)
