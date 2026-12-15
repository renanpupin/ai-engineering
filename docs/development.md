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

```bash
curl -s -X POST http://localhost:3000/v1/policy/questions \
  -H 'content-type: application/json' \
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

Run from `ml/`.

| Command | What it does |
|---|---|
| `uv sync` | Create or update `.venv` with Python 3.12 and dev tools |
| `uv run pytest` | Tests, including cross-language contract tests |
| `uv run ruff check .` | Lint |
| `uv run ruff format .` | Format (`--check` to verify only) |
| `uv run mypy` | Strict type checking |
| `uv add <package>` | Add a runtime dependency |
| `uv add --dev <package>` | Add a development dependency |

## 7. Before opening a pull request

```bash
pnpm format && pnpm check
cd ml && uv run ruff format . && uv run ruff check . && uv run mypy && uv run pytest
```

## 8. Troubleshooting

| Problem | Fix |
|---|---|
| `ERR_PNPM_IGNORED_BUILDS` | A dependency wants to run an install script. Review it, then `pnpm approve-builds <package>`; the approval is saved in `pnpm-workspace.yaml` under `allowBuilds` |
| `schemas/*.json is up to date` test fails | Run `pnpm contracts:generate` and commit the result |
| `missing-tsc-transpiler` from `pnpm arch` | dependency-cruiser does not support TypeScript 7.0; keep `typescript` on 6.x until 7.1 |
| `pnpm: command not found` | Run `corepack enable` |
| Python version errors | `uv python install 3.12 && uv sync` |
| `AllModelsFailedError ... ollama/... (unavailable)` | Ollama is not running or not reachable: `ollama serve`, check `OLLAMA_BASE_URL` |
| `AllModelsFailedError ... (invalid_request)` with Ollama | The model is not pulled: `ollama pull <model>` |
| API returns `502 structured_output_invalid` | The model did not return valid JSON twice; try a larger model (`mid` tier or the `anthropic` profile) |
| `price_missing` warning in logs | Add the model to `config/pricing.yaml` (a test also enforces this) |
| `ECONNREFUSED 127.0.0.1:5432` | Start the database: `docker compose up -d postgres` |
| `503 policy_not_indexed` / `/ready` says "no policy ingested" | `pnpm ingest:policy data/policy/credit-policy-2026.1.md` |
| Every question answers "not covered" | `min_similarity` in `config/retrieval.yaml` is too high for your embedding model; check `best_similarity` in the response and run `pnpm eval:retrieval --min-similarity <n>` |
| `returned N dimensions; config expects 768` | The embedding model does not match `config/retrieval.yaml` and the migration; change both and re-ingest |
