# Eval recordings

Recorded model and tool answers for the quality evals (ADR-0017), one JSON Lines file per suite and model profile: `<suite>.<profile>.jsonl`.

- `pnpm eval:quality` (cache mode) calls real models and appends new answers here.
- CI runs `pnpm eval:quality --mode replay --gate`: answers come only from these files, so the run is free, fast and deterministic. A changed prompt, parameter, context or tool input has no recording and fails the gate until the eval is re-run with real models and the new recordings are committed.
