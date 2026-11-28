# Reranking

> Re-scoring retrieved candidates with a stronger model so the best few reach the LLM.

## What it is

A reranker (typically a **cross-encoder**) reads the query and each candidate together and outputs a relevance score. It is slower than vector similarity, so it runs on a small candidate set (e.g. top 20) to pick the final top-k (e.g. 5).

## Why it matters

First-stage retrieval optimizes recall; reranking optimizes precision. Better precision means fewer, better chunks in the context: higher quality, lower cost.

## How it works

Retrieve broadly (high recall) → rerank (high precision) → apply relevance threshold → pass top-k to generation. An LLM can also act as a reranker, at higher cost.

## In Lumen

- Cross-encoder over top 20 → top 5 before generation (FR-011).
- Rerank uplift (M-R04) is reported on every retrieval change.

## Pitfalls and trade-offs

- Reranking too many candidates adds latency.
- A reranker trained on a different domain can hurt; measure it.

## Related

**Specs:** FR-011, M-R04

**See also:** [Hybrid search](hybrid-search.md), [Context evaluation](../02-prompt-and-context/context-evaluation.md)
