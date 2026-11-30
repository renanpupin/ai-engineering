# lumen-ml

The Python part of Lumen (ADR-0012): risk model training, evaluation, fairness, experiment tracking, the model server and the `lumen-risk` MCP server.

Phase 0 contains only the project setup and the cross-language contract tests. Training and serving arrive in Phase 3 (`specs/roadmap.md`).

```bash
uv sync                 # create .venv with Python 3.12 and dev tools
uv run pytest           # tests, including contract tests against packages/contracts
uv run ruff check .     # lint
uv run ruff format .    # format
uv run mypy             # strict type checking
```
