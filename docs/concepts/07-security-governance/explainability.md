# Explainability

> Making it understandable why the system produced a given output.

## What it is

Explainability provides reasons for outputs. For tabular models, **feature attributions** (e.g. SHAP values) show which inputs pushed a prediction up or down. For LLM outputs, explanations are **rationales grounded in cited evidence**.

## Why it matters

People affected by decisions, analysts and auditors need reasons. Explanations also expose errors: a rationale citing an irrelevant factor reveals a bug.

## How it works

Two layers in Lumen:

1. **Model layer**: `explain_score` returns signed feature contributions.
2. **Language layer**: the Risk agent explains only those contributions in plain language; the Reviewer checks consistency.

An LLM must never invent reasons the model did not use.

## In Lumen

- FR-022 (feature attributions) and the `risk_consistency` criterion of the Reviewer agent.

## Pitfalls and trade-offs

- Plausible narratives that do not reflect what the model actually computed.

## Related

**Specs:** FR-022, AG-04, AG-05

**See also:** [Bias and fairness](bias-and-fairness.md), [Citations & grounding](../03-retrieval/citations-and-grounding.md)

**References:** Lundberg & Lee, *A Unified Approach to Interpreting Model Predictions* (SHAP, 2017)
