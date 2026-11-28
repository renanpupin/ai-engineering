# Embeddings

> Dense vectors that place semantically similar content close together, enabling search by meaning.

## What it is

An embedding model maps text (or images) to a fixed-length vector of floats, e.g. 768 or 1536 dimensions. Texts with similar meaning have vectors with high **cosine similarity**, even if they share no words ("debt service coverage" ≈ "ability to pay installments").

## Why it matters

Embeddings are the basis of semantic search, RAG, clustering, deduplication, semantic caching and long-term memory retrieval. Their quality directly limits retrieval quality, and therefore answer quality.

## How it works

```mermaid
flowchart LR
    D["Policy chunk"] --> EM["Embedding model"] --> V1["vector"]
    Q["User question"] --> EM2["Same embedding model"] --> V2["vector"]
    V1 & V2 --> SIM["cosine similarity"] --> RANK["ranked chunks"]
```

The **same model** must be used for documents and queries. Changing the model requires re-embedding the corpus.

## In Lumen

- Policy chunks are embedded at ingestion and stored in pgvector with their metadata (FR-010).
- Redacted case summaries are embedded for long-term memory retrieval.
- The semantic cache uses embedding similarity to detect repeated questions.

## Pitfalls and trade-offs

- Mixing vectors from different models or versions in one index.
- Assuming embeddings capture exact terms, numbers or IDs well — combine with keyword search.
- Not versioning the embedding model with the index.

## Related

**Specs:** FR-010, M-R01–M-R03

**See also:** [Vector database](../03-retrieval/vector-database.md), [Hybrid search](../03-retrieval/hybrid-search.md), [Semantic caching](../08-infrastructure/semantic-caching.md)
