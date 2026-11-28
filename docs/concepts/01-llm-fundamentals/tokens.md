# Tokens

> The unit an LLM reads, writes, is limited by and bills by.

## What it is

A token is a piece of text produced by the model's **tokenizer**: a word, part of a word, punctuation or whitespace. In English, one token is roughly four characters or three quarters of a word; other languages, code and numbers often use more tokens per character. Images and audio are also converted into tokens.

## Why it matters

Tokens drive three things engineers must manage: **cost** (providers price input and output tokens separately, output usually several times more), **latency** (output tokens are generated one at a time) and **capacity** (the context window is a token limit).

## How it works

- **Input tokens**: system prompt + instructions + history + retrieved context + tool results.
- **Output tokens**: everything the model generates, including reasoning tokens for reasoning models.
- **Cached input tokens**: some providers discount repeated prompt prefixes (prompt caching).

Cost of one call ≈ `input_tokens × input_price + output_tokens × output_price`.

## In Lumen

- Every LLM call records input, output and cached tokens plus estimated cost from a versioned price table (FR-003).
- Each request has a **token budget**; a call that would exceed it is refused before it is sent.
- Dashboards break down tokens by agent and model (M-C03) to find where the spend goes.

## Pitfalls and trade-offs

- Counting characters instead of tokens gives wrong budgets; use the provider's tokenizer or usage fields.
- Long system prompts are paid on every call; keep them tight or cache the prefix.
- Verbose outputs (and hidden reasoning) are the most expensive tokens.

## Related

**Specs:** FR-003, NFR-C01–NFR-C03, M-C01–M-C03

**See also:** [Cost control](../06-operations/cost-control.md), [Context window](context-window.md)
