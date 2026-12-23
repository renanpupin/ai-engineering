# Architecture Decision Records

An ADR records one significant decision: the context, the options considered, the choice and its consequences. ADRs are immutable once `Accepted`; a later ADR can supersede an earlier one.

**Statuses:** `Proposed` → `Accepted` → (`Deprecated` | `Superseded by ADR-XXXX`)

**When to write one:** a choice that is hard to reverse, affects several components, changes a contract, or trades off quality attributes (cost, latency, safety, maintainability).

| ADR | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-spec-driven-development.md) | Spec-driven development | Accepted |
| [0003](0003-clean-architecture-and-ddd.md) | Clean Architecture with DDD (ports and adapters) | Accepted |
| [0004](0004-provider-agnostic-llm-and-model-routing.md) | Provider-agnostic LLM port and model routing | Accepted |
| [0005](0005-python-fastapi-pydantic.md) | Python, FastAPI and Pydantic | Superseded by 0012 |
| [0006](0006-agent-orchestration.md) | Agent orchestration framework | Proposed (custom orchestrator in use, see 0016) |
| [0007](0007-vector-store.md) | Vector store | Accepted (pgvector, see 0014) |
| [0008](0008-mcp-for-tools.md) | MCP for agent tools | Accepted |
| [0009](0009-ml-lifecycle-mlflow.md) | MLflow for experiment tracking and model registry | Accepted (see 0015) |
| [0010](0010-observability-stack.md) | Observability: OpenTelemetry and Langfuse | Proposed |
| [0011](0011-human-in-the-loop-by-default.md) | Human-in-the-loop by default | Accepted |
| [0012](0012-hybrid-typescript-python-stack.md) | Hybrid stack: TypeScript for the product, Python for ML | Accepted |
| [0013](0013-local-first-model-profiles.md) | Local-first model profiles | Accepted |
| [0014](0014-rag-pipeline-design.md) | RAG pipeline design | Accepted |
| [0015](0015-risk-model-lifecycle.md) | Risk model lifecycle | Accepted |
| [0016](0016-agent-workflow-design.md) | Agent workflow design | Accepted |
| [0017](0017-evaluation-strategy.md) | Evaluation strategy: oracle labels, record/replay and regression gates | Accepted |
| [0018](0018-governance-guardrails-rbac-audit.md) | Governance: guardrails, RBAC, audit trail and human review | Accepted |

Use [`template.md`](template.md) for new ADRs.
