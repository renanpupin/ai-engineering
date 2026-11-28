# Evals

> Systematic, repeatable measurement of AI output quality on representative datasets.

## What it is

An eval runs a system (or component) over a dataset of inputs with expected outcomes or grading criteria, and produces metrics. Evals are to AI behavior what tests are to code — but they measure rates, not pass/fail on a single case.

## Why it matters

You cannot improve or safely change what you do not measure. Evals let you compare prompts, models and retrieval settings objectively, catch regressions, and justify decisions (e.g. a cheaper model) with data.

## How it works

Ingredients:

1. **Dataset**: representative and edge cases, versioned (DS-01..DS-07).
2. **Task runner**: executes the component with pinned versions.
3. **Graders**: deterministic checks first, LLM judges where needed, humans for calibration.
4. **Metrics + thresholds**: tied to specs (`M-*`).
5. **Reports**: stored per run, comparable over time.

Types: offline (pre-release) and online (sampled production traffic).

## In Lumen

- Nine evals EV-01..EV-09 defined in `specs/evals.md`, mostly blocking in CI.
- Production feedback is promoted into datasets after review.

## Pitfalls and trade-offs

- Tiny or unrepresentative datasets that give false confidence.
- Optimizing for the eval instead of the task (overfitting).
- Never refreshing datasets as the product changes.

## Related

**Specs:** evals.md, metrics.md

**See also:** [LLM-as-a-judge](llm-as-a-judge.md), [Regression testing](regression-testing.md), [Evaluation tools](evaluation-tools.md)
