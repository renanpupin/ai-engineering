# Bias and Fairness

> Measuring and limiting unjustified differences in outcomes between groups of people.

## What it is

Bias is a systematic error that disadvantages some groups. It can come from data (historical decisions), features (proxies for protected attributes), models, or LLM-generated text (tone, assumptions). Fairness metrics quantify differences in outcomes between groups.

## Why it matters

Credit is a domain where unfair outcomes are harmful and regulated. A model can be accurate overall and still systematically worse for a group. Fairness must be measured; it cannot be assumed.

## How it works

| Metric | Definition |
|---|---|
| Disparate impact ratio | Approval rate of a group ÷ reference group (common band 0.8–1.25) |
| Equal opportunity difference | Difference in true positive rates between groups |
| Counterfactual consistency | Changing only a sensitive attribute does not change the outcome or rationale |

Mitigations: remove sensitive attributes and proxies from features, rebalance or reweight data, adjust thresholds, review rationales with counterfactual tests.

## In Lumen

- Sensitive attributes exist only in synthetic evaluation data, never as features (GOV-06).
- Fairness metrics gate model promotion and decision-affecting prompt changes (EV-08).

## Pitfalls and trade-offs

- Removing a sensitive attribute but keeping a strong proxy (e.g. location).
- Different fairness metrics can conflict; choose and justify.

## Related

**Specs:** GOV-06–GOV-09, M-F01–M-F03, EV-08

**See also:** [Explainability](explainability.md), [Training](../01-llm-fundamentals/training.md)
