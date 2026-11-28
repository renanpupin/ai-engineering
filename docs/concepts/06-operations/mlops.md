# MLOps

> Engineering practices for the full lifecycle of ML models: data, training, release, serving and monitoring.

## What it is

MLOps applies DevOps principles to machine learning: versioned data and code, reproducible training, automated validation, controlled promotion, monitored serving and retraining triggers.

## Why it matters

Most ML failures happen after the notebook: models that cannot be reproduced, silently drift, or ship without validation. MLOps makes a model an operable, auditable production asset.

## How it works

Lifecycle: **data → features → train → evaluate → register → deploy → monitor → retrain**. See [06-ml-lifecycle](../../architecture/06-ml-lifecycle.md).

## In Lumen

- The risk model follows the full lifecycle with MLflow tracking and registry (ADR-0009).
- Promotion is gated by performance (M-ML*) and fairness (M-F*) thresholds.

## Pitfalls and trade-offs

- Training–serving skew: features computed differently at inference.
- No owner for monitoring after deployment.

## Related

**Specs:** FR-020–FR-022, ADR-0009

**See also:** [Experiment tracking](experiment-tracking.md), [Model registry](model-registry.md), [Drift](drift.md)
