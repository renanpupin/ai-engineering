# Chunking

> Splitting documents into retrievable units — small enough to be precise, large enough to be meaningful.

## What it is

Chunking divides documents into pieces that are embedded and retrieved independently. Strategies range from fixed-size windows to structure-aware splits (by heading or section) and semantic splits.

## Why it matters

Chunk boundaries decide what the retriever can find. Too small and a rule loses its conditions; too large and the chunk is diluted and expensive to include. It is one of the highest-leverage, least glamorous decisions in RAG.

## How it works

| Strategy | When it fits |
|---|---|
| Fixed size + overlap | Unstructured text |
| Structure-aware (headings, sections) | Policies, manuals, contracts |
| Semantic (split on topic shifts) | Long narrative documents |
| Parent–child | Retrieve small chunks, return their larger parent section |

Always keep metadata: document, version, section id, position.

## In Lumen

- Section-aware chunking (~400 tokens, ~15 % overlap) that preserves `section_id` for citations.
- The default is a hypothesis; it is validated with M-R01/M-R02 and recorded in an ADR.

## Pitfalls and trade-offs

- Splitting tables or lists in the middle.
- Losing headings, which carry the meaning of a section.
- Tuning chunk size without a retrieval eval.

## Related

**Specs:** FR-010, M-R01, M-R02

**See also:** [RAG](rag.md), [Context evaluation](../02-prompt-and-context/context-evaluation.md)
