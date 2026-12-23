# 02 — Containers

Level 2 of the C4 model: the deployable units, their responsibilities and how they communicate.

```mermaid
flowchart LR
    subgraph Clients
        UI["Review UI<br/>minimal web"]
        CLI["CLI"]
    end

    subgraph Lumen
        API["<b>API</b><br/>Fastify · TS<br/>auth, RBAC, guardrails,<br/>case submission"]
        Q[["<b>Queue</b><br/>cases table<br/>SKIP LOCKED"]]
        WK["<b>Agent workers</b><br/>orchestrator + agents"]
        RT["<b>LLM gateway</b><br/>router, budgets,<br/>semantic cache"]

        subgraph MCP["MCP servers"]
            MP["lumen-policy"]
            MR["lumen-risk"]
            MD["lumen-docs"]
            MC["lumen-cases"]
        end

        MS["<b>Model server</b><br/>Python · risk model inference"]
        ING["<b>Ingestion job</b><br/>policy chunk + embed"]
        TR["<b>Training pipeline</b><br/>batch job"]

        DB[("<b>PostgreSQL</b><br/>cases, audit,<br/>pgvector, memory")]
        OS[("<b>Object storage</b><br/>documents, artifacts")]
        CACHE[("<b>Redis</b><br/>cache, rate limits")]
        MLF["<b>MLflow</b><br/>tracking + registry"]
    end

    LLM["LLM providers"]
    OBS["OTel collector →<br/>Langfuse / Prometheus / Grafana"]

    UI --> API
    CLI --> API
    API --> DB
    API --> OS
    API --> Q
    Q --> WK
    WK --> RT --> LLM
    RT --> CACHE
    WK --> MP & MR & MD & MC
    MP --> DB
    MD --> OS
    MC --> DB
    MR --> MS
    MS --> MLF
    ING --> DB
    ING --> RT
    TR --> MLF
    API & WK & RT & MCP & MS -. OTLP .-> OBS
```

| Container | Technology | Responsibility | Scales by |
|---|---|---|---|
| API | TypeScript · Fastify | Auth, RBAC, input guardrails, idempotent submission, reads | Replicas (stateless) |
| Queue | PostgreSQL `cases` table, `FOR UPDATE SKIP LOCKED` (ADR-0016) | Decouple submission from processing; backpressure | — |
| Agent workers | TypeScript | Run the orchestrator and agents per case | Replicas on queue depth |
| LLM gateway | TypeScript module or service | Tier routing, fallback, token budgets, cost tracking, semantic cache | Replicas |
| MCP servers | MCP TypeScript SDK; `lumen-risk` with MCP Python SDK | Expose policy search, risk scoring, document parsing, case actions | Replicas |
| Model server | Python · FastAPI / MLflow serving | Low-latency risk model inference | Replicas |
| Ingestion job | TypeScript · batch | Chunk, embed and index policy versions | On demand |
| Training pipeline | Python · batch | Train, evaluate and register risk models | On demand |
| PostgreSQL + pgvector | PostgreSQL | Cases, audit log, vectors, long-term memory | Vertical, read replicas |
| Object storage | S3 / MinIO | Documents and artifacts | Managed |
| MLflow | MLflow | Experiments and model registry | Single instance |

**Languages:** TypeScript for the product containers, Python for training, the model server and `lumen-risk` (ADR-0012). The MCP protocol is the boundary between them.

**Why a queue:** a full case takes tens of seconds and calls external models. Async processing keeps the API fast, absorbs spikes and allows retries without losing work (NFR-S03, NFR-R04).
