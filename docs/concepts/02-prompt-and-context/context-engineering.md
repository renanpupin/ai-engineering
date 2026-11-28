# Context Engineering

> Deciding what goes into the context, in what form, order and size — the core skill of building agents.

## What it is

Context engineering is the discipline of designing the information an LLM receives at each step: what to retrieve, what to summarize, what to drop, how to format it and how much room each part gets. Prompt engineering is about the instructions; context engineering is about everything around them.

## Why it matters

Agents run many calls with growing state. Without deliberate selection, context grows until it is expensive, slow and noisy, and quality drops. Good context engineering raises quality and lowers cost at the same time.

## How it works

Techniques:

- **Select**: retrieve only relevant chunks (RAG, rerank, thresholds).
- **Compress**: summarize history and tool results; keep IDs and numbers verbatim.
- **Isolate**: give sub-agents their own focused context instead of one giant shared one.
- **Order**: instructions first, key data near the question.
- **Budget**: cap each section's share of the window.
- **Persist outside the window**: keep state in memory stores and fetch it when needed.

## In Lumen

- Each specialized agent receives only the context for its task (isolation).
- Case memory stores intermediate results; the Orchestrator fetches summaries, not raw outputs.
- Budgets per section are enforced by the context builder.

## Pitfalls and trade-offs

- Summaries that drop the numbers or citations that matter.
- Optimizing context without measuring (context evaluation).

## Related

**Specs:** AG-01, NFR-C03, M-R*

**See also:** [Context evaluation](context-evaluation.md), [Memory](../04-agentic/memory.md), [RAG](../03-retrieval/rag.md)
