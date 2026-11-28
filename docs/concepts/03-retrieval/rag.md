# Retrieval-Augmented Generation (RAG)

> Retrieve relevant documents at query time and make the model answer from them, with citations.

## What it is

RAG combines a **retriever** (finds relevant passages in a knowledge base) with a **generator** (an LLM that answers using those passages). Knowledge lives in documents you control, not in model weights.

## Why it matters

It grounds answers in authoritative, current, permissioned sources; enables citations and audits; and updates knowledge by re-indexing instead of retraining. For a policy-driven domain like credit, an answer without a source is not acceptable.

## How it works

```mermaid
flowchart LR
    Q["Question"] --> R["Retrieve<br/>hybrid search"] --> RR["Rerank"] --> C["Build context"] --> G["Generate<br/>with citations"] --> V["Validate citations"] --> A["Answer"]
```

Two pipelines: **ingestion** (parse → chunk → embed → index) and **query** (retrieve → rerank → generate → verify). See [05-rag-pipeline](../../architecture/05-rag-pipeline.md).

## In Lumen

- The Policy agent answers only from the credit policy and must cite `section_id`s (FR-011).
- If no chunk passes the relevance threshold, it abstains (FR-012).
- Retrieval and generation are evaluated separately (EV-01, EV-02).

## Pitfalls and trade-offs

- Garbage in: bad parsing or chunking caps quality regardless of the model.
- Retrieval returning outdated versions or documents the user cannot see.
- Generating fluent answers from weakly related chunks — use thresholds and abstention.

## Related

**Specs:** FR-010–FR-012, EV-01–EV-03

**See also:** [Chunking](chunking.md), [Hybrid search](hybrid-search.md), [Reranking](reranking.md), [Citations & grounding](citations-and-grounding.md)

**References:** Lewis et al., *Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks* (2020)
