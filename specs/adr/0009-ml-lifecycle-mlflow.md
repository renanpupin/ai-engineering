# ADR-0009 — MLflow for experiment tracking and model registry

- **Status:** Accepted (2026-12-15, details in [ADR-0015](0015-risk-model-lifecycle.md))
- **Date:** 2026-11-23
- **Related specs:** FR-020, M-ML*, M-F*

## Context
The risk model needs reproducible training, comparable experiments, versioned artifacts and controlled promotion to production.

## Options considered
| Option | Pros | Cons |
|---|---|---|
| MLflow | Open source, tracking + registry + serving, runs locally | Self-hosted server to operate |
| Weights & Biases | Excellent UI and collaboration | SaaS, cost |
| Custom (files + Git) | No dependencies | Reinventing tracking and registry |

## Decision
MLflow for tracking and registry. Promotion to `production` is gated by M-ML* and M-F* thresholds in CI.
