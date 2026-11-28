# AIOps

> Using automation and AI to run operations: anomaly detection, alert correlation, triage.

## What it is

AIOps applies analytics and AI to operational data — metrics, logs, traces, incidents — to detect anomalies, reduce alert noise, find root causes and automate responses. (Not to be confused with "operating AI", which is MLOps/LLMOps.)

## Why it matters

AI systems have many more signals (quality, cost, drift, provider health) than classic services. Static thresholds alone either miss problems or flood on-call with noise.

## How it works

Examples: anomaly detection on cost per case vs. a rolling baseline; correlating a quality drop with a provider model update; automatic rollback of a canary when online evals fall; summarizing incidents from traces with an LLM.

## In Lumen

- Anomaly alerts on cost, quality and latency (09-observability).
- Automatic canary rollback on SLO or online eval failure (10-deployment).

## Pitfalls and trade-offs

- Automated actions without guardrails or audit.

## Related

**Specs:** NFR-O04

**See also:** [Production monitoring](production-monitoring.md), [Observability](observability.md)
