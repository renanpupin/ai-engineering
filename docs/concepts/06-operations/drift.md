# Data and Model Drift

> When production data or model behavior moves away from what the model was trained on.

## What it is

**Data drift**: the distribution of inputs changes (e.g. applicants with higher debt). **Concept drift**: the relationship between inputs and outcomes changes (e.g. an economic shock). **Prediction drift**: the output distribution shifts. For LLM systems, drift also comes from **provider model updates** and changing user questions.

## Why it matters

Models degrade silently. Drift monitoring is the early-warning system that triggers investigation or retraining before decisions go wrong.

## How it works

Population Stability Index per feature: `PSI = Σ (actual% − expected%) × ln(actual% / expected%)`. Rule of thumb: < 0.1 stable, 0.1–0.2 moderate, > 0.2 significant.

For LLM components: track online eval scores and output distributions (e.g. outcome mix, escalation rate) over time.

## In Lumen

- PSI on key features and on scores, alert at 0.2 (M-ML04, M-ML05).
- Online groundedness and escalation rate act as drift signals for the LLM side.

## Pitfalls and trade-offs

- Alerting on every small shift (alert fatigue).
- Retraining automatically on drifted data without review.

## Related

**Specs:** M-ML04, M-ML05, M-H01

**See also:** [Production monitoring](production-monitoring.md), [MLOps](mlops.md)
