# Development Guide

Every command needed to set up, run and verify Lumen locally. CI runs the same checks (`.github/workflows/ci.yml`).

## 1. Requirements

| Tool | Version | Install |
|---|---|---|
| Node.js | 22+ (see `.nvmrc`) | `nvm install && nvm use` |
| pnpm | pinned in `package.json` (`packageManager`) | `corepack enable` |
| uv | latest | `curl -LsSf https://astral.sh/uv/install.sh \| sh` or `brew install uv` |
| Python | 3.12 (managed by uv, see `ml/.python-version`) | installed automatically by `uv sync` |
| Ollama | latest (models and embeddings for the default `local` profile) | https://ollama.com or `brew install ollama` |
| Docker | with Compose (PostgreSQL + pgvector) | https://docs.docker.com/get-docker/ |

## 2. First-time setup

```bash
git clone https://github.com/renanpupin/ai-engineering.git
cd ai-engineering

# TypeScript workspace
nvm use
corepack enable
pnpm install

# Python ML project
cd ml
uv sync
cd ..

# Configuration and local models
cp .env.example .env
ollama pull llama3.2:3b         # small tier of the "local" profile
ollama pull qwen2.5:7b          # optional: mid tier (falls back to llama3.2:3b)
ollama pull nomic-embed-text    # embeddings for retrieval (768 dimensions)

# Database and policy index
docker compose up -d postgres   # PostgreSQL 17 + pgvector on localhost:5432
pnpm db:migrate
pnpm ingest:policy data/policy/credit-policy-2026.1.md
```

## 3. TypeScript (product)

Run from the repository root.

| Command | What it does |
|---|---|
| `pnpm check` | Everything below except format fixes: typecheck + lint + architecture + tests |
| `pnpm typecheck` | Strict TypeScript type checking across all packages and apps |
| `pnpm lint` | Biome lint and format check |
| `pnpm format` | Biome: apply formatting and safe lint fixes |
| `pnpm arch` | Clean Architecture layer rules (dependency-cruiser, ADR-0003) |
| `pnpm test` | Vitest: unit, integration and contract tests |
| `pnpm test:watch` | Vitest in watch mode (TDD loop) |
| `pnpm vitest run packages/domain` | Run the tests of one package |
| `pnpm vitest run --coverage` | Tests with coverage report |
| `pnpm dev:api` | API with hot reload on http://localhost:3000 |

```bash
curl http://localhost:3000/health   # {"status":"ok"}
curl http://localhost:3000/ready    # {"status":"ready","checks":{}}
```

Environment variables for the API: `PORT` (default `3000`), `HOST` (default `0.0.0.0`).

## 4. LLM calls and RAG

| Command | What it does |
|---|---|
| `pnpm ask "What is the minimum DSCR?"` | One question through the full stack: retrieve → versioned prompt → budget → router → model → validated, cited JSON |
| `pnpm dev:api` then the `curl` below | Same through the HTTP API; `GET /ready` checks the database and the index |
| `pnpm db:migrate` | Applies `infra/db/migrations/*.sql` (also done automatically on startup) |
| `pnpm ingest:policy <file>` | Parses, chunks, embeds and indexes a policy version (re-running replaces that version) |
| `pnpm eval:retrieval --offline` | EV-01/EV-03 retrieval eval on PGlite + hashing embedder: no Docker, no Ollama (runs in CI) |
| `pnpm eval:retrieval` | Same eval against your database and the embedder in `config/retrieval.yaml` (ingest first) |
| `pnpm eval:retrieval --gate` | Exits with an error when a metric misses its target in `specs/metrics.md` |

## 4b. Agent workflow (cases)

Needs the database with the policy ingested, Ollama, and a promoted risk model (`cd ml && uv run python -m lumen_ml.train && uv run python -m lumen_ml.promote --version 1 --approved-by "$USER"`).

| Command | What it does |
|---|---|
| `pnpm case:demo data/applications/strong-bakery.json` | Submits an application and runs the agents immediately; prints the case with plan, steps, tokens and cost |
| `pnpm dev:worker` | Worker that processes received cases from the queue (run alongside `pnpm dev:api`) |

Every `/v1` call needs a bearer token. Locally, `config/auth.yaml` has one public token per role: `dev-analyst-token`, `dev-reviewer-token`, `dev-admin-token`, `dev-auditor-token` (development only).

```bash
ANALYST='authorization: Bearer dev-analyst-token'
REVIEWER='authorization: Bearer dev-reviewer-token'
curl -s -X POST http://localhost:3000/v1/cases -H "$ANALYST" \
  -H 'content-type: application/json' -H "idempotency-key: $(uuidgen)" \
  --data @data/applications/borderline-logistics.json
curl -s http://localhost:3000/v1/cases/<case_id> -H "$ANALYST"
# A reviewer decides an escalated case; a reason is required to override the recommendation
curl -s -X POST http://localhost:3000/v1/cases/<case_id>/decision -H "$REVIEWER" \
  -H 'content-type: application/json' -d '{"outcome":"refer","reason":"Needs the 2024 audited accounts"}'
# Audit trail (auditor or admin)
curl -s http://localhost:3000/v1/audit/cases/<case_id> -H 'authorization: Bearer dev-auditor-token'
```

| File | What to change there |
|---|---|
| `config/agents.yaml` | Step and token limits per case, escalation rules, agent prompt versions, worker polling |
| `config/tools.yaml` | MCP servers the agents use (`lumen-risk` over stdio or HTTP) |
| `config/auth.yaml` | Development users, roles and tokens (`LUMEN_AUTH_TOKENS` replaces them with a JSON list) |
| `data/applications/*.json` | Synthetic applications (approve, refer, reject profiles) |

```bash
curl -s -X POST http://localhost:3000/v1/policy/questions \
  -H 'authorization: Bearer dev-analyst-token' -H 'content-type: application/json' \
  -d '{"question":"What is the minimum debt service coverage ratio?"}'
```

Configuration (`.env`, see `.env.example`):

| Variable | Default | Purpose |
|---|---|---|
| `LUMEN_MODEL_PROFILE` | `local` | Profile in `config/models.yaml`: `local` (Ollama) or `anthropic` |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama server |
| `ANTHROPIC_API_KEY` | — | Enables `anthropic/*` models; without it they are skipped |
| `DATABASE_URL` | `postgres://lumen:lumen@localhost:5432/lumen` | PostgreSQL with pgvector (docker-compose) |
| `LUMEN_POLICY_ANSWER_PROMPT` | `policy.answer@2.0.0` | Prompt version used by the policy Q&A use case |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | API server |

Where things live:

| File | What to change there |
|---|---|
| `config/models.yaml` | Which models serve each tier, fallback order, timeout, retries, token budget |
| `config/pricing.yaml` | Price per million tokens; bump `version` when prices change |
| `config/retrieval.yaml` | Embedding model, chunking, top-k, abstention threshold, reranker on/off |
| `data/policy/*.md` | Policy documents (frontmatter + numbered sections) to ingest |
| `evals/datasets/*.jsonl` | Evaluation datasets; add a new version instead of editing one |
| `infra/db/migrations/*.sql` | Database schema; add a new numbered file, never edit an applied one |
| `prompts/<name>/<version>.yaml` | Prompts; add a new version file instead of editing a released one, and update `CHANGELOG.md` |

## 4c. Quality evals (Phase 5)

| Command | What it does |
|---|---|
| `pnpm eval:quality` | EV-04 extraction, EV-05 end-to-end decisions, EV-07 judge calibration with real models (cache mode: reuses recordings, records new answers) |
| `pnpm eval:quality --suite judge --limit 5` | One suite, first cases only |
| `pnpm eval:quality --mode replay --gate` | What CI runs: recorded answers only, fails on missing recordings, missed targets or regressions |
| `pnpm eval:quality --update-baseline` | Accept the current metrics as the baseline (commit `evals/baselines/`) |
| `pnpm eval:generate` | Regenerate DS-03, DS-04, DS-05 and DS-07 from the seed |
| `pnpm eval:security --gate` | EV-06: DS-05 through the guardrails (offline, in CI); misses and the holdout score are printed |

After changing a prompt, model or agent: run `pnpm eval:quality` (needs Ollama and the trained risk model), check the gates, and commit the new `evals/recordings/` (and the baseline if the change is intended). Reports go to `evals/reports/` (git-ignored). The **Live evals** GitHub workflow does the same on demand.

## 5. Contracts

The Zod schemas in `packages/contracts/src` are the source of truth (ADR-0012).

| Command | What it does |
|---|---|
| `pnpm contracts:generate` | Regenerates `packages/contracts/schemas/*.json` from Zod |

After changing a contract:

1. Run `pnpm contracts:generate` and commit the updated JSON Schema files.
2. Run `pnpm test` and `cd ml && uv run pytest`: both validate the shared fixtures in `packages/contracts/fixtures/`.
3. Breaking changes need a major version and an ADR (`specs/contracts/README.md`).

## 6. Python (ML)

Run from `ml/`. Configuration: `config/risk-model.yaml` (data size, candidates, gates).

| Command | What it does |
|---|---|
| `uv sync` | Create or update `.venv` with Python 3.12 and all ML dependencies |
| `uv run python -m lumen_ml.train` | Generate the synthetic dataset, train candidates, evaluate quality and fairness, register the model as `candidate` if every gate passes |
| `uv run python -m lumen_ml.train --rows 5000` | Faster training run |
| `uv run python -m lumen_ml.promote --version <n> --approved-by <name>` | Human-approved promotion: moves the `production` alias to a version that passed the gates |
| `uv run mlflow ui --backend-store-uri sqlite:///mlflow.db` | MLflow UI on http://localhost:5000: runs, metrics, reports, registered versions |
| `uv run uvicorn lumen_ml.serving.model_server:create_app_from_env --factory --port 8010` | HTTP model server (`POST /v1/score`, `POST /v1/explain`, `GET /health`) |
| `uv run python -m lumen_ml.serving.mcp_risk` | `lumen-risk` MCP server over stdio (`--transport streamable-http` for HTTP) |
| `uv run python -m lumen_ml.gen_contracts` | Regenerate the Pydantic contract models after `pnpm contracts:generate` |
| `uv run pytest` | Tests: features, bands, metrics, training, registry, promotion, scorer, servers, contracts |
| `uv run ruff check . && uv run ruff format .` | Lint and format |
| `uv run mypy` | Strict type checking |
| `uv add <package>` / `uv add --dev <package>` | Add a dependency |

First run, end to end:

```bash
cd ml
uv run python -m lumen_ml.train                                  # prints metrics, gates and the registered version
uv run python -m lumen_ml.promote --version 1 --approved-by "$USER"
curl -s -X POST http://localhost:8010/v1/score -H 'content-type: application/json' -d '{"features":
  {"annual_revenue":1500000,"ebitda":150000,"total_debt":600000,"cash":90000,
   "monthly_operating_expenses":110000,"monthly_debt_service":14000,
   "years_in_business":6,"top_customer_share":0.45}}'                # with the model server running
```

Environment for the servers: `MLFLOW_TRACKING_URI` (default `sqlite:///ml/mlflow.db`), `LUMEN_RISK_MODEL_ALIAS` (default `production`). MLflow data (`ml/mlflow.db`, `ml/mlartifacts/`) is local and git-ignored.

## 7. Before opening a pull request

```bash
pnpm format && pnpm check
cd ml && uv run ruff format . && uv run ruff check . && uv run mypy && uv run pytest && uv run python -m lumen_ml.gen_contracts --check
```

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `ERR_PNPM_IGNORED_BUILDS` | A dependency wants to run an install script. Review it, then `pnpm approve-builds <package>`; the approval is saved in `pnpm-workspace.yaml` under `allowBuilds` |
| `schemas/*.json is up to date` test fails | Run `pnpm contracts:generate` and commit the result |
| `missing-tsc-transpiler` from `pnpm arch` | dependency-cruiser does not support TypeScript 7.0; keep `typescript` on 6.x until 7.1 |
| `pnpm: command not found` | Run `corepack enable` |
| Python version errors | `uv python install 3.12 && uv sync` |
| `Gates failed: model not registered` | A metric missed its gate in `config/risk-model.yaml`; the printed `gates` show which. Inspect the run in the MLflow UI |
| `Registered model alias production not found` | No version was promoted yet: `uv run python -m lumen_ml.promote --version <n> --approved-by <name>` |
| `contracts_models.py is out of date` | `pnpm contracts:generate`, then `cd ml && uv run python -m lumen_ml.gen_contracts` |
| `AllModelsFailedError ... ollama/... (unavailable)` | Ollama is not running or not reachable: `ollama serve`, check `OLLAMA_BASE_URL` |
| `AllModelsFailedError ... (invalid_request)` with Ollama | The model is not pulled: `ollama pull <model>` |
| API returns `502 structured_output_invalid` | The model did not return valid JSON twice; try a larger model (`mid` tier or the `anthropic` profile) |
| `price_missing` warning in logs | Add the model to `config/pricing.yaml` (a test also enforces this) |
| `ECONNREFUSED 127.0.0.1:5432` | Start the database: `docker compose up -d postgres` |
| `503 policy_not_indexed` / `/ready` says "no policy ingested" | `pnpm ingest:policy data/policy/credit-policy-2026.1.md` |
| Every question answers "not covered" | `min_similarity` in `config/retrieval.yaml` is too high for your embedding model; check `best_similarity` in the response and run `pnpm eval:retrieval --min-similarity <n>` |
| Case ends `awaiting_review` with `processing_failed` | Open `steps` in the case: the failed step has the error (e.g. risk tool unavailable, budget exceeded) |
| `401 unauthenticated` | Add `-H 'authorization: Bearer dev-analyst-token'` (or the token of the role you need) |
| `403 forbidden` | The role may not do that (matrix in `specs/security-governance.md` §5); denials are in the audit trail |
| `422 guardrail_blocked` on a question | The question looks like a prompt injection; `detail` names the rule. Rephrase, or if it is a false positive add it to DS-05 as `benign` and adjust `packages/application/src/guardrails/injection.ts` |
| `audit_events is append-only` | Expected: the audit table rejects updates and deletes by design (ADR-0018) |
| CI: `requests had no recording` | A prompt, context or tool input changed: run `pnpm eval:quality` locally and commit `evals/recordings/` |
| CI: `❌ regression` in a quality gate | A metric dropped more than 2 pp from `evals/baselines/`; fix it or, if intended, `--update-baseline` with a justification |
| `lumen-risk ... unavailable` | Train and promote the model (`cd ml && uv run python -m lumen_ml.train`, then `promote`); check `config/tools.yaml` |
| `returned N dimensions; config expects 768` | The embedding model does not match `config/retrieval.yaml` and the migration; change both and re-ingest |
