# Context Evaluation

> Measuring whether the context given to the model was relevant, sufficient and used.

## What it is

Context evaluation separates two failure types: the **context was bad** (retrieval missed the right section, or added noise) versus the **model was bad** (the right context was there, but the answer ignored or contradicted it).

## Why it matters

Without this separation, teams tune prompts to fix retrieval problems, or swap models to fix context problems. Measuring the context first tells you which component to fix.

## How it works

| Metric | Question | How |
|---|---|---|
| Context recall | Did the context contain everything needed? | Required sections from the golden set present in top-k |
| Context precision | How much of the context was relevant? | Share of relevant chunks |
| Faithfulness / groundedness | Did the answer stick to the context? | Judge + citation checks |
| Context utilization | Did the answer use the key evidence? | Cited sections vs. required sections |

## In Lumen

- EV-01 measures retrieval quality (M-R01–M-R03) independently of generation.
- EV-02 measures groundedness and citation validity on the same dataset.

## Pitfalls and trade-offs

- Evaluating only the final answer hides retrieval regressions.
- Golden datasets that are too easy (one obvious section per question).

## Related

**Specs:** EV-01, EV-02, M-R01–M-R04

**See also:** [Evals](../05-quality/evals.md), [Reranking](../03-retrieval/reranking.md)
