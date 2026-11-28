# Hybrid Search

> Combining keyword search and vector search to get both exact matches and semantic matches.

## What it is

Hybrid search runs a lexical retriever (BM25 / full-text) and a dense (vector) retriever, then merges the results, commonly with **Reciprocal Rank Fusion (RRF)**: `score = Σ 1 / (k + rank)`.

## Why it matters

Vector search understands meaning but is weak on exact terms, codes and numbers ("section 4.2", "DSCR 1.25"). Keyword search is the opposite. Together they are more robust than either alone.

## How it works

```mermaid
flowchart LR
    Q["Query"] --> BM["BM25"] --> F["RRF fusion"]
    Q --> VEC["Vector search"] --> F
    F --> RR["Rerank"] --> TOP["Top-k"]
```

## In Lumen

- PostgreSQL full-text + pgvector, fused with RRF, filtered by version and permission.
- Compared against vector-only on EV-01 before adoption.

## Pitfalls and trade-offs

- Unnormalized score mixing; prefer rank-based fusion.
- Different filters applied to the two retrievers.

## Related

**Specs:** FR-011, M-R01–M-R03

**See also:** [Vector database](vector-database.md), [Reranking](reranking.md)
