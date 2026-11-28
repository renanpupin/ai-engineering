# Evaluation Tools

> Frameworks and platforms for building datasets, running evals and tracking results.

## What it is

Evaluation tools provide dataset management, runners, built-in metrics (faithfulness, relevance), LLM-judge templates, experiment comparison and integration with tracing.

## Why it matters

They save building infrastructure from scratch and make results visible to the team. But the important parts — datasets, rubrics, thresholds — are yours; tools only run them.

## How it works

| Tool | Typical use |
|---|---|
| Langfuse | Datasets, experiments, scores linked to traces, online evals |
| Ragas | RAG metrics: faithfulness, context precision / recall (Python; optional cross-check) |
| promptfoo | Prompt comparisons and red-team suites in CI |
| Vitest | Deterministic graders and orchestration of eval runs (TypeScript) |
| Commercial LLM observability (e.g. LangSmith, Datadog) | Managed alternatives |

## In Lumen

- Eval runs are orchestrated with Vitest-based runners and promptfoo; scores are pushed to Langfuse (ADR-0010, ADR-0012). Risk model evaluation stays in Python.
- Tools stay behind thin wrappers so they can be replaced.

## Pitfalls and trade-offs

- Adopting a tool's default metrics without checking they fit your task.

## Related

**Specs:** ADR-0010, evals.md

**See also:** [Evals](evals.md), [Tracing](../06-operations/tracing.md)
