# Vector Database

> Storage and fast similarity search over embeddings, with metadata filtering.

## What it is

A vector database stores embeddings and finds the nearest ones to a query vector using **approximate nearest neighbor (ANN)** indexes such as HNSW or IVF. Production use also needs metadata filters, hybrid (keyword) search, updates and access control.

## Why it matters

Exact search over millions of vectors is too slow; ANN indexes trade a small amount of recall for large speedups. Filters (version, tenant, permission) are what make vector search safe in multi-user systems.

## How it works

| Option | Strength | Trade-off |
|---|---|---|
| pgvector | Same database as app data; transactions; simple ops | Fewer specialized features at very large scale |
| Qdrant / Weaviate / Milvus | Purpose-built, fast filtering, hybrid | Another system to operate |
| Managed services | No ops | Cost, lock-in |

Key settings: distance metric (cosine), index type and parameters (e.g. HNSW `m`, `ef_search`), filter fields.

## In Lumen

- pgvector behind a `VectorStore` port (ADR-0007, Proposed).
- Every query filters by `policy_version` and permissions (SEC-09).
- Swapping to a dedicated engine is an adapter change, not a rewrite.

## Pitfalls and trade-offs

- Post-filtering after ANN can return too few results; prefer filtered search.
- Not re-indexing when the embedding model changes.
- Choosing a vector DB before knowing corpus size and query patterns.

## Related

**Specs:** ADR-0007, FR-010, SEC-09

**See also:** [Embeddings](../01-llm-fundamentals/embeddings.md), [Hybrid search](hybrid-search.md)
