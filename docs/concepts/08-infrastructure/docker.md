# Docker

> Packaging each service with its runtime so it runs the same everywhere.

## What it is

Docker builds **images** (immutable filesystem + runtime config) and runs them as **containers**. Compose defines multi-container local environments.

## Why it matters

Reproducible environments remove "works on my machine", make CI match production, and are the unit Kubernetes schedules.

## How it works

Practices: multi-stage builds, small base images, non-root user, pinned dependencies, one process per container, health checks, images tagged by commit SHA with an SBOM.

## In Lumen

- One image per service (api, workers, mcp-*, model-server); `docker compose up` for local (NFR-M04).

## Pitfalls and trade-offs

- Huge images with build tools and secrets baked in.

## Related

**Specs:** NFR-M04, NFR-SEC05

**See also:** [Kubernetes](kubernetes.md), [CI/CD](ci-cd.md)
