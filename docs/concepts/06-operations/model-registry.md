# Model Registry

> A versioned catalog of models with lifecycle stages and approvals.

## What it is

A model registry stores immutable model versions with metadata (metrics, lineage, owner) and a stage: `staging`, `production`, `archived`. Serving systems load models by stage or version, not by file path.

## Why it matters

It decouples training from deployment, enables approvals and instant rollback, and answers the auditor's question: "which model made this decision?".

## How it works

See the stage diagram in [06-ml-lifecycle](../../architecture/06-ml-lifecycle.md). Promotion requires passing gates and, for production, admin approval after shadow scoring.

## In Lumen

- MLflow Model Registry; every `RiskAssessment` records `model_version`.
- Rollback = re-point production to the previous version.

## Pitfalls and trade-offs

- Mutable "latest" models with no version pinning.

## Related

**Specs:** FR-020, FR-021, GOV-04

**See also:** [Experiment tracking](experiment-tracking.md), [Audit trail](../07-security-governance/audit-trail.md)
