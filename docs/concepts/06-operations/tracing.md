# Tracing

> Following a single request across every service, agent step, tool call and model call.

## What it is

A trace is a tree of **spans**; each span is a timed operation (an API call, an agent step, a retrieval, an LLM call) with attributes. A shared trace ID propagates across process boundaries.

## Why it matters

In a multi-agent system one user request becomes dozens of operations. Tracing shows where time, tokens and errors are, and is the primary debugging tool for agent behavior.

## How it works

LLM span attributes (GenAI conventions): model, provider, input/output tokens, temperature, prompt name and version, finish reason; content (prompt and completion) captured with redaction and sampling. See the trace example in [09-observability](../../architecture/09-observability.md).

## In Lumen

- One trace per case linking API, plan, agents, MCP tools, retrieval and LLM calls (FR-060).
- Feedback and online eval scores are attached to traces.

## Pitfalls and trade-offs

- Broken context propagation across queues — the trace splits in two.
- High-cardinality attributes that explode storage costs.

## Related

**Specs:** FR-060, NFR-O01

**See also:** [Observability](observability.md), [Evaluation tools](../05-quality/evaluation-tools.md)
