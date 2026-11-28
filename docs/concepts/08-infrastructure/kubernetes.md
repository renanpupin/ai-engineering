# Kubernetes

> Orchestrating containers: scheduling, scaling, healing and rolling out services.

## What it is

Kubernetes runs containers across a cluster. Key objects: **Deployments** (stateless services), **Jobs/CronJobs** (batch), **Services/Ingress** (networking), **HPA** (autoscaling), **ConfigMaps/Secrets**, node pools (e.g. GPU).

## Why it matters

It provides horizontal scaling, self-healing, rolling and canary deployments and resource isolation — the operational base for stateless AI services and GPU inference.

## How it works

Scale each component on its own bottleneck: API on CPU/RPS, workers on **queue depth** (KEDA), model server on latency, GPU pool to zero when idle. See [10-deployment](../../architecture/10-deployment.md).

## In Lumen

- Helm chart in `infra/helm/lumen`; HPA/KEDA per component (NFR-S04).

## Pitfalls and trade-offs

- Using Kubernetes before you need it — local Compose comes first.
- No resource requests/limits, leading to noisy neighbors.

## Related

**Specs:** NFR-S01–NFR-S04

**See also:** [Docker](docker.md), [GPU / inference serving](gpu-inference-serving.md)
