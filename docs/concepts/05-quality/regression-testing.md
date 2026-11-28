# Regression Testing

> Making sure a change to a prompt, model or retrieval setting does not make anything worse.

## What it is

Regression testing re-runs a fixed suite after every change and compares results to a baseline. For AI systems, the "suite" is the eval datasets and the comparison is metric-level, with tolerances.

## Why it matters

AI changes have non-local effects: a prompt tweak that fixes one case can break ten others; a model upgrade can shift tone or format. Without regression gates, quality erodes silently.

## How it works

Policy in Lumen: a change fails if any blocking metric falls below target **or** drops more than 2 percentage points versus `main`. Runs are seeded, use pinned model versions and `temperature = 0` for graded steps. Results are diffed per case to show what changed.

## In Lumen

- CI runs affected evals when prompts, models, retrieval or agent code change (07-llmops-quality).
- The eval report is posted on the pull request.

## Pitfalls and trade-offs

- Noise mistaken for regression: run enough cases and repeat flaky ones.
- Baselines that drift because they are never pinned.

## Related

**Specs:** evals.md (regression policy)

**See also:** [Evals](evals.md), [CI/CD](../08-infrastructure/ci-cd.md)
