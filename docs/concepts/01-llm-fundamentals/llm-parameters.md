# LLM Parameters

> The knobs that control how a model generates text: randomness, length and stopping.

## What it is

Two different things are called "parameters". **Model parameters** are the learned weights (e.g. "a 70B model"). **Generation parameters** are request settings that control decoding. This page is about the second.

## Why it matters

The same prompt can be reliable or erratic depending on generation settings. Extraction and grading need determinism; brainstorming benefits from variety. Choosing them deliberately per task is cheap and has large effects on quality and cost.

## How it works

| Parameter | Effect | Typical use |
|---|---|---|
| `temperature` | Scales randomness of sampling. 0 ≈ greedy | 0 for extraction and judging; 0.3–0.7 for writing |
| `top_p` | Samples only from the smallest token set whose probability sums to *p* | Usually tune temperature **or** top_p, not both |
| `top_k` | Samples only from the *k* most likely tokens | Local models |
| `max_tokens` | Hard cap on output length | Always set: protects latency and cost |
| `stop` | Sequences that end generation | Structured or delimited output |
| `seed` | Makes sampling reproducible where supported | Evals |
| Reasoning effort / thinking budget | How much a reasoning model "thinks" | Hard cases only |

## In Lumen

- Parameters live next to each prompt in `prompts/` and are versioned with it (FR-002).
- Graded steps (extraction, judging) use `temperature = 0`; explanations use a low non-zero value.
- `max_tokens` is always set and derived from the agent's token budget.

## Pitfalls and trade-offs

- `temperature = 0` reduces but does not guarantee determinism across provider versions.
- Changing a parameter is a behavior change: it must go through the same eval gate as a prompt change.
- Not every provider supports every parameter; the adapter maps or ignores them explicitly.

## Related

**Specs:** FR-002, evals.md (regression policy)

**See also:** [Prompt management](../06-operations/prompt-management.md), [Reasoning models](reasoning-models.md)
