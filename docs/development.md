# Development Guide

Every command needed to set up, run and verify Lumen locally. CI runs the same checks (`.github/workflows/ci.yml`).

## 1. Requirements

| Tool | Version | Install |
|---|---|---|
| Node.js | 22+ (see `.nvmrc`) | `nvm install && nvm use` |
| pnpm | pinned in `package.json` (`packageManager`) | `corepack enable` |
| uv | latest | `curl -LsSf https://astral.sh/uv/install.sh \| sh` or `brew install uv` |
| Python | 3.12 (managed by uv, see `ml/.python-version`) | installed automatically by `uv sync` |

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

## 4. Contracts

The Zod schemas in `packages/contracts/src` are the source of truth (ADR-0012).

| Command | What it does |
|---|---|
| `pnpm contracts:generate` | Regenerates `packages/contracts/schemas/*.json` from Zod |

After changing a contract:

1. Run `pnpm contracts:generate` and commit the updated JSON Schema files.
2. Run `pnpm test` and `cd ml && uv run pytest`: both validate the shared fixtures in `packages/contracts/fixtures/`.
3. Breaking changes need a major version and an ADR (`specs/contracts/README.md`).

## 5. Python (ML)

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

## 6. Before opening a pull request

```bash
pnpm format && pnpm check
cd ml && uv run ruff format . && uv run ruff check . && uv run mypy && uv run pytest
```

## 7. Troubleshooting

| Problem | Fix |
|---|---|
| `ERR_PNPM_IGNORED_BUILDS` | A dependency wants to run an install script. Review it, then `pnpm approve-builds <package>`; the approval is saved in `pnpm-workspace.yaml` under `allowBuilds` |
| `schemas/*.json is up to date` test fails | Run `pnpm contracts:generate` and commit the result |
| `missing-tsc-transpiler` from `pnpm arch` | dependency-cruiser does not support TypeScript 7.0; keep `typescript` on 6.x until 7.1 |
| `pnpm: command not found` | Run `corepack enable` |
| Python version errors | `uv python install 3.12 && uv sync` |
