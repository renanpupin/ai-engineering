# Few-Shot Prompting

> Including a few worked input → output examples so the model copies the pattern.

## What it is

Few-shot prompting adds a small number (typically 2–8) of examples to the prompt. The model infers the format, granularity and edge-case handling from them (in-context learning).

## Why it matters

Examples are often more precise than instructions: they show the unit, the period, how to mark a missing field, what "good" looks like. They are the best tool for consistent extraction and formatting.

## How it works

```text
<example>
  <input>Revenue (2025): € 1.2M</input>
  <output>{"name":"annual_revenue","value":1200000,"unit":"EUR","period":"FY2025"}</output>
</example>
<example>
  <input>EBITDA: not reported</input>
  <output>{"name":"ebitda","value":null,"status":"missing"}</output>
</example>
```

Examples can be **static** (fixed in the prompt) or **dynamic** (retrieved per request by similarity).

## In Lumen

- The Document agent uses few-shot examples per document type, including a "missing" example (FR-031).
- Examples are versioned with the prompt and drawn from the extraction dataset (DS-03) but never from its test split.

## Pitfalls and trade-offs

- Examples bias outputs toward their content; vary them.
- Leaking eval examples into the prompt inflates eval scores.
- Every example costs tokens on every call.

## Related

**Specs:** FR-031, DS-03, EV-04

**See also:** [Zero-shot](zero-shot.md), [Evals](../05-quality/evals.md)

**References:** Brown et al., *Language Models are Few-Shot Learners* (2020)
