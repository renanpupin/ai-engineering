# Prompt Engineering

> Designing instructions, examples and structure so a model produces reliable outputs.

## What it is

Prompt engineering is the practice of writing and iterating prompts — instructions, examples, delimiters, output formats — and measuring the effect. In production it is closer to software engineering than to wordsmithing: prompts are versioned, reviewed, tested and rolled back.

## Why it matters

The prompt is the main lever on behavior that requires no training. Small changes can improve or silently break quality, which is why prompts need the same discipline as code.

## How it works

Practical principles:

1. **Be explicit** about the task, audience, constraints and success criteria.
2. **Separate** instructions from data with clear delimiters (XML-style tags).
3. **Show, don't only tell**: add examples for format and edge cases (few-shot).
4. **Specify the output** with a schema.
5. **Give an out**: allow "unknown" / abstain instead of forcing an answer.
6. **Iterate with evals**, not with impressions from a few manual tries.

## In Lumen

- Prompts are YAML files with template, parameters, version and changelog.
- Every change runs the affected evals and posts a report on the pull request (07-llmops-quality).

## Pitfalls and trade-offs

- Overfitting a prompt to a handful of examples.
- Prompt bloat: every added rule costs tokens on every call.
- Model upgrades can change how prompts are interpreted — re-run evals.

## Related

**Specs:** FR-002, evals.md

**See also:** [Zero-shot](zero-shot.md), [Few-shot](few-shot.md), [Chain-of-Thought](chain-of-thought.md), [ReAct](react.md), [Prompt management](../06-operations/prompt-management.md)
