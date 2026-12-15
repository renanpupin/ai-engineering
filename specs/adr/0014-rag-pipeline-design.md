# ADR-0014 — RAG pipeline design

- **Status:** Accepted
- **Date:** 2026-12-15
- **Related specs:** FR-010–FR-012, EV-01, EV-03, M-R01–M-R04, ADR-0007

## Context

Phase 2 grounds policy answers in the credit policy. Decisions were needed on embeddings, chunking, search, reranking, abstention and how to evaluate them without heavy infrastructure.

## Decisions

| Concern | Decision | Why | Alternatives |
|---|---|---|---|
| Vector store | **pgvector** (accepts ADR-0007): HNSW cosine index + generated `tsvector` in one table | One database for vectors, text search and app data; transactional re-ingestion | Qdrant (more features, one more service) |
| Embeddings | `nomic-embed-text` (768 dims) via Ollama, with its task prefixes; `HashingEmbedder` for tests and offline runs | Local and free; prefixes improve retrieval for this model | Hosted embedding APIs |
| Chunking | **Section-aware**: one chunk never crosses a numbered section; long sections split by paragraph with 1-paragraph overlap; chunk text starts with `section_id title` | Every chunk has exactly one citable section id; headings carry meaning | Fixed-size windows |
| Search | **Hybrid**: vector + full-text (OR of terms), fused with **RRF** (k = 60), top 5 | Vectors miss exact terms and numbers; keywords miss paraphrases | Vector only |
| Reranking | `Reranker` port; **LLM reranker** (`retrieval.rerank@1.0.0`) available, **off by default** | Cross-encoders need a Python sidecar or hosted API (ADR-0012); turn on only if EV-01 shows uplift (M-R04) | Cross-encoder sidecar |
| Abstention | Two layers: (1) retrieval abstains when the best cosine similarity < `min_similarity`; (2) the model may answer `covered: false` | (1) avoids an LLM call for unrelated questions; (2) catches related-but-not-covered questions | Model-only abstention |
| Grounding | Model returns `cited_sections`; a validator rejects citations not in the context and covered answers without citations; one repair attempt | Fabricated citations are caught deterministically (M-Q04) | Trusting model citations |
| Versions | Every chunk and query is scoped to a `policy_version`; default is the latest by effective date | Audits need the policy that was in force (FR-010) | Single mutable index |
| Testing | SQL adapters are tested against **PGlite + pgvector** (Postgres compiled to WASM) | Real SQL, no Docker needed in tests or CI | Mocks; Testcontainers |

## Evaluation

`pnpm eval:retrieval` runs EV-01 and the retrieval part of EV-03 on DS-01 and DS-02 (`unrelated` cases). `--offline` uses PGlite and the hashing embedder and runs in CI as a gate.

Baseline (offline, hashing embedder, top 5): recall@5 0.917, MRR 0.875, abstention on unrelated questions 1.0, false abstentions 8.3 %. The misses are plural/singular forms ("exchanges", "assistants"), the gap that a semantic embedding model is expected to close. Online numbers with `nomic-embed-text` are to be recorded here after the first run.

**M-R02 (precision@k ≥ 70 %) is not gated.** With top-k = 5 and one expected section per question, the best achievable precision is about 20–40 %, so the target as written is unreachable by design. It should be redefined as precision of the chunks the model actually cites, or measured at k = 1; until then it is reported only.

## Consequences

- `min_similarity` depends on the embedding model and must be re-tuned when the model changes (offline runs use 0.12, `nomic-embed-text` starts at 0.45).
- Changing the embedding model or its dimension requires a migration and a full re-ingestion.
- Related-but-not-covered questions (DS-02 `related_not_covered`) depend on the model's judgement; they are evaluated with answer evals in Phase 5.
