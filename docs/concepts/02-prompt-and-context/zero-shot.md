# Zero-Shot Prompting

> Solving a task from instructions alone, without examples.

## What it is

In zero-shot prompting the model receives a task description and the input, with no worked examples. It relies entirely on what the model learned during training and instruction tuning.

## Why it matters

It is the simplest and cheapest technique: shortest prompts, no example maintenance. Modern models handle many tasks well zero-shot, so it is the right starting point and the baseline every other technique must beat.

## How it works

```text
Classify the document type. Answer with one of:
balance_sheet, bank_statement, company_registration, other.

<document>…</document>
```

## In Lumen

- Document type classification before extraction.
- The Risk agent's explanation step: it receives feature attributions and explains them, no examples needed.

## Pitfalls and trade-offs

- Output format drifts without examples or a schema.
- Ambiguous labels are interpreted inconsistently; define them.

## Related

**Specs:** AG-02, AG-04

**See also:** [Few-shot](few-shot.md), [Structured outputs](../01-llm-fundamentals/structured-outputs.md)
