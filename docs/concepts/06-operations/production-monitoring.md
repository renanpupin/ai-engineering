# Production Monitoring

> Dashboards, SLOs and alerts that tell you the system is healthy, affordable and correct.

## What it is

Monitoring tracks defined indicators (**SLIs**) against targets (**SLOs**) and alerts when they are at risk. For AI systems the indicators span four dimensions: **service health, cost, quality and safety**.

## Why it matters

A system can be up, fast and wrong. Classic monitoring catches outages; AI monitoring must also catch quality drops, cost spikes and abuse.

## How it works

Alert on **error budget burn rate** rather than raw thresholds, so alerts fire when the SLO is genuinely at risk. Dashboards and alerts are listed in [09-observability](../../architecture/09-observability.md).

## In Lumen

- Six dashboards (health, cost, quality, HITL, safety, risk model) and five alert classes.

## Pitfalls and trade-offs

- Dashboards nobody looks at; alerts nobody owns.

## Related

**Specs:** metrics.md, NFR-O03, NFR-O04

**See also:** [AIOps](aiops.md), [Drift](drift.md)
