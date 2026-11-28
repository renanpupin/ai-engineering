# Infrastructure as Code (IaC)

> Defining infrastructure in versioned code, reviewed and applied like any other change.

## What it is

IaC tools (Terraform, Pulumi) declare cloud resources — networks, clusters, databases, buckets, IAM — in code. Changes are planned (diff), reviewed and applied.

## Why it matters

Reproducible environments, auditable changes, disaster recovery and no manual drift between staging and production.

## How it works

Modules per concern (network, cluster, database, storage, observability) composed per environment. `terraform plan` on PR, `apply` after merge. Remote state with locking.

## In Lumen

- `infra/terraform/modules` and `infra/terraform/envs/{staging,production}`.

## Pitfalls and trade-offs

- Manual console changes that drift from code.
- Secrets in state or variables files.

## Related

**Specs:** roadmap.md phase 8

**See also:** [CI/CD](ci-cd.md), [Kubernetes](kubernetes.md)
