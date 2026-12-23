# ADR-0017 — Evaluation strategy: oracle labels, record/replay and regression gates

- **Status:** Accepted
- **Date:** 2026-12-23
- **Related specs:** EV-04, EV-05, EV-07, M-Q01, M-Q02, M-Q05, M-Q06, M-Q09, M-C01, specs/evals.md (regression policy)

## Context

Phase 5 must make quality measurable and enforceable: changes to prompts, models or agent code should be gated by evals, as tests gate code. Three problems: labeled data, the cost and non-determinism of model calls, and running evals in CI without models.

## Decisions

| Concern | Decision | Why |
|---|---|---|
| Labels for decisions (DS-04) | Generated cases labeled by a **policy oracle**: a deterministic reading of the synthetic policy (scope, sector, years, DSCR, leverage, liquidity, concentration, amount) | Expected outcomes are reproducible and traceable to sections; risk bands (model output) are deliberately not used by the oracle |
| Extraction data (DS-03) | The same generated cases' documents with their ground-truth figures | One generator, consistent datasets |
| Judge calibration (DS-07) | 12 good drafts and 12 drafts with known flaws (wrong outcome, wrong figures, vague rationale), labeled by construction | Measures whether the judge can be trusted; labels should still be reviewed by a person before relying on them |
| Reproducibility | Datasets generated from a seed (`pnpm eval:generate`); a test fails if committed files drift | Never edited by hand |
| Model and tool calls | **Record/replay** (`RecordingLLMProvider`, `RecordingToolGateway`): `live`, `cache` (reuse, record misses), `replay` (recorded only). Key = hash of the full request | Evals become cheap and deterministic; any prompt, context or tool input change is a cache miss |
| Retrieval inside agent evals | PGlite + hashing embedder | Deterministic, offline; retrieval quality is measured separately (EV-01) |
| Regression policy | A blocking metric fails below its target (specs/metrics.md) or when more than 2 pp worse than its committed baseline (`evals/baselines/`); cost may rise at most USD 0.01 per case | Same rule for every suite |
| CI | `pnpm eval:quality --mode replay --gate` on every pull request. Without recordings the suites are skipped with a notice; with recordings, a miss fails ("re-record required") | Pull requests never call models, yet prompt changes cannot slip through once recordings exist |
| Live runs | Locally (`pnpm eval:quality`) or the manual **Live evals** workflow (Ollama on CPU), which uploads reports and recordings | Models are needed only when something changed |

## Consequences

- Until the first live run is committed (`evals/recordings/*.jsonl`, `evals/baselines/*.json`), the quality gate in CI is a no-op that says so.
- Recordings are per model profile (`local`, `anthropic`); results are comparable only within a profile.
- The oracle encodes the policy a second time. If the policy changes, the oracle and DS-04 must change in the same pull request.
- The critical-error metric (approving what the policy rejects) has a target of zero: one such case fails the gate.
