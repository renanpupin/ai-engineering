# Context Window

> The maximum number of tokens a model can consider in one call — its working memory.

## What it is

The context window is the total token capacity for a single request: system prompt, conversation, retrieved documents, tool results **and** the generated output. Modern models range from tens of thousands to over a million tokens.

## Why it matters

Everything the model knows about the task must fit in the window. But a bigger window is not free: more tokens cost more, increase latency, and models often use information in the middle of long contexts less reliably ("lost in the middle"). Fitting the *right* information is an engineering problem, not a capacity problem.

## How it works

```mermaid
flowchart LR
    W["Context window"] --- S["System prompt"]
    W --- H["History / memory"]
    W --- R["Retrieved context"]
    W --- T["Tool results"]
    W --- O["Reserved for output"]
```

A context budget assigns a share of the window to each part and enforces it before the call.

## In Lumen

- A context builder assembles each call with explicit budgets per section.
- Long histories are **compacted** (summarized) instead of truncated blindly.
- Retrieved text is reranked and trimmed to top-k so only the most relevant chunks enter the window.

## Pitfalls and trade-offs

- Filling the window because you can: higher cost, slower, and often worse answers.
- Forgetting to reserve room for the output, which causes truncated responses.
- Putting critical instructions only in the middle of very long contexts.

## Related

**Specs:** NFR-C03, AG-01 limits

**See also:** [Context engineering](../02-prompt-and-context/context-engineering.md), [Memory](../04-agentic/memory.md)
