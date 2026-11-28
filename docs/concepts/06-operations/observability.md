# Observability

> Understanding what the system is doing — and why — from its outputs: traces, metrics and logs.

## What it is

Observability is the ability to answer new questions about a system's behavior without shipping new code. It rests on three signals: **traces** (request flows), **metrics** (aggregates over time) and **logs** (discrete events). For AI systems, add **LLM-specific data**: prompts, completions, tokens, cost, eval scores and user feedback.

## Why it matters

Agents make decisions at runtime. When an output is wrong, you need to see exactly which context, prompt version, tool results and model produced it.

## How it works

Standard instrumentation (OpenTelemetry, GenAI semantic conventions) → collector (redaction, sampling) → backends (Langfuse for LLM views; Prometheus/Grafana for metrics). See [09-observability](../../architecture/09-observability.md).

## In Lumen

- 100 % of requests traced; structured JSON logs with trace and case IDs (NFR-O01, NFR-O02).

## Pitfalls and trade-offs

- Logging raw prompts with PII.
- Instrumenting with vendor-specific SDKs only, which locks you in.

## Related

**Specs:** NFR-O01–NFR-O04, ADR-0010

**See also:** [Tracing](tracing.md), [Production monitoring](production-monitoring.md)
