# Hallucination Handling

> Preventing, detecting and containing outputs that are not supported by evidence.

## What it is

A hallucination is an output that is fluent but unsupported or false: an invented number, a non-existent policy rule, a fabricated citation. It is an inherent property of generative models, so systems must be designed around it.

## Why it matters

In credit decisions a single invented figure can change an outcome. The goal is not zero hallucinations from the model, but zero unsupported claims reaching a decision.

## How it works

Defense in depth:

| Layer | Control |
|---|---|
| Prevent | Ground with RAG; constrain with schemas; allow `missing` / abstain; low temperature |
| Detect | Citation existence checks; numeric cross-checks against extracted data; AI judge groundedness |
| Contain | Block or revise; escalate to human; never auto-issue adverse decisions |
| Learn | Log, label and add failures to eval datasets |

## In Lumen

- Invariant: every claim has a citation; extracted fields below confidence are `missing`.
- M-Q03, M-Q04 and M-Q06 are blocking metrics.

## Pitfalls and trade-offs

- Relying on a single detection method.
- Prompts that pressure the model to always answer.

## Related

**Specs:** M-Q03, M-Q04, M-Q06, FR-012, FR-031

**See also:** [Citations & grounding](../03-retrieval/citations-and-grounding.md), [LLM-as-a-judge](llm-as-a-judge.md)
