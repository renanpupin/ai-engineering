# ADR-0012 — Hybrid stack: TypeScript for the product, Python for ML

- **Status:** Accepted
- **Date:** 2026-11-28
- **Supersedes:** ADR-0005
- **Related specs:** NFR-M01–NFR-M04, contracts/README.md

## Context

ADR-0005 chose Python for everything. Re-evaluating before any code exists:

- The **product side** (API, agent orchestration, MCP servers, guardrails, evals) has first-class TypeScript support: the official MCP TypeScript SDK, Zod for schemas and structured outputs, LangGraph.js, OpenTelemetry JS, Langfuse JS and promptfoo.
- The **ML side** (training, explainability, fairness, experiment tracking, model registry) has no serious TypeScript equivalent: scikit-learn, XGBoost, SHAP, Fairlearn and MLflow are Python.
- Many production AI teams split the same way: product and agents in TypeScript, ML in Python, with explicit contracts between them.

## Options considered

| Option | Pros | Cons |
|---|---|---|
| Python only (ADR-0005) | One toolchain | Weaker fit for product and web; misses TS-first MCP and schema tooling |
| TypeScript only | One toolchain, strong typing end to end | No credible stack for training, SHAP, fairness, MLflow |
| **Hybrid: TS product + Python ML** | Best tool per job; realistic architecture; MCP is the natural boundary | Two toolchains in CI; cross-language contracts must be enforced |

## Decision

**TypeScript** (strict) for the product:

| Concern | Choice |
|---|---|
| Runtime / package manager | Node.js LTS, pnpm workspaces |
| API | Fastify (schema-first, OpenAPI generation) |
| Schemas, contracts, structured outputs | Zod; JSON Schema generated from Zod |
| Agents / orchestration | Custom orchestrator first, LangGraph.js adapter to compare (ADR-0006) |
| MCP servers | Official MCP TypeScript SDK (`lumen-policy`, `lumen-docs`, `lumen-cases`) |
| Persistence | PostgreSQL + pgvector via Drizzle ORM |
| Tests | Vitest (unit, integration, contract); Testcontainers |
| Evals | Vitest-based runners + promptfoo; scores to Langfuse |
| Quality | `tsc --strict`, Biome (lint + format), dependency-cruiser (layer rules) |
| Telemetry | OpenTelemetry JS, Langfuse JS SDK |

**Python** for ML, isolated in `ml/`:

| Concern | Choice |
|---|---|
| Tooling | `uv`, pytest, ruff, mypy |
| Training | scikit-learn, XGBoost |
| Explainability / fairness | SHAP, Fairlearn |
| Tracking / registry | MLflow (ADR-0009) |
| Serving | FastAPI model server + `lumen-risk` MCP server (MCP Python SDK) |

## Cross-language contracts

```mermaid
flowchart LR
    Z["Zod schemas<br/>packages/contracts"] --> JS["JSON Schema<br/>generated, versioned"]
    JS --> PY["Pydantic models<br/>generated for ml/"]
    JS --> CT["Contract tests<br/>both sides validate against it"]
    TS["TS agents"] -->|MCP| RISK["lumen-risk (Python)"]
```

- **Zod is the source of truth**; JSON Schema is generated and committed.
- Python models for `lumen-risk` are generated from that JSON Schema.
- CI runs contract tests on both sides against the same schema; a breaking change fails both.

## Consequences

- Positive: each layer uses its strongest ecosystem; MCP becomes a real language boundary, which is how tools are meant to be reused.
- Negative: two toolchains, two base images, two dependency update streams.
- Follow-ups: rerankers and OCR are reached through adapters (hosted API or a Python sidecar); decided when Phase 2 and Phase 4 start.

## How we will know it was right

Contract tests catch every cross-language break before merge; ML changes never require changes in TypeScript code except through versioned contracts.
