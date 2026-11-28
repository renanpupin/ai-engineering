# Citations & Grounding

> Every claim points to its source, and claims without a source are not allowed.

## What it is

**Grounding** means the answer is supported by provided evidence rather than the model's prior knowledge. **Citations** make that support explicit and checkable: each claim references a document location or policy section.

## Why it matters

Citations turn an opaque answer into a verifiable one. They let users check, let judges evaluate faithfulness, and let auditors reconstruct why a decision was made.

## How it works

Verification in two steps:

1. **Deterministic**: every citation exists (the `section_id` is in the retrieved set and the policy version).
2. **Semantic**: the cited text actually supports the claim (LLM judge on samples or all critical outputs).

## In Lumen

- `citations` has `min_length=1` in agent schemas; output guardrails reject uncited claims.
- Citation validity (M-Q04) and groundedness (M-Q03) are blocking eval metrics.

## Pitfalls and trade-offs

- Fabricated citations that look valid — always check existence.
- Citing a section that is related but does not support the claim.

## Related

**Specs:** FR-011, M-Q03, M-Q04, domain invariant 3

**See also:** [Hallucination handling](../05-quality/hallucination-handling.md), [LLM-as-a-judge](../05-quality/llm-as-a-judge.md)
