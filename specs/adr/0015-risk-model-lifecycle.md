# ADR-0015 — Risk model lifecycle

- **Status:** Accepted
- **Date:** 2026-12-15
- **Related specs:** FR-020–FR-022, M-ML01–M-ML05, M-F01–M-F03, GOV-06–GOV-09, ADR-0009, ADR-0012

## Context

Phase 3 delivers the tabular risk model behind the `lumen-risk` MCP server. Decisions were needed on data, candidates, explanations, gates, promotion and serving.

## Decisions

| Concern | Decision | Why |
|---|---|---|
| Data | **Seeded synthetic dataset** (`lumen_ml/synthetic.py`): raw financials, a default label drawn from a known risk function of the policy ratios, and a synthetic sensitive attribute `owner_group` | Reproducible, measurable, no real personal data. The attribute exists only to measure fairness |
| Features | Raw financials in; ratios computed by one shared function (`features.derive`) for training **and** serving: DSCR, leverage, liquidity, years, concentration, log revenue, margin | Avoids training–serving skew; ratios mirror policy section 4 |
| Candidates | Logistic regression (standardized) and XGBoost; the best by **validation AUC** is evaluated once on the **holdout** set | A simple baseline must be beaten, not assumed beaten |
| Explanations | **Exact SHAP values without the `shap` package**: XGBoost's native TreeSHAP (`pred_contribs`) and coefficient × standardized value for the linear model, rescaled from log-odds to probability units | Fewer heavy dependencies; additive and exact |
| Gates | In `config/risk-model.yaml`: AUC ≥ 0.75, KS ≥ 0.35, Brier ≤ 0.15, disparate impact 0.8–1.25, equal opportunity difference ≤ 0.10 | Specs M-ML*, M-F* made executable |
| Registry | MLflow (accepts ADR-0009), SQLite backend locally. Passing gates → registered version tagged `gates_passed=true`, alias **`candidate`** | Every version is reproducible: dataset hash, git commit, parameters, metrics, report |
| Promotion | `lumen_ml.promote` moves alias **`production`**, only for versions with `gates_passed=true`, and records `approved_by` | Promotion is a human decision (policy 5.3, Model Risk Committee); rollback = move the alias back |
| Serving | `RiskScorer` loads `models:/lumen-risk@production`; exposed by a FastAPI model server and by the `lumen-risk` MCP server (MCP Python SDK 2.x) | One scorer, two transports |
| MCP in-process | The MCP server loads the model in-process instead of calling the model server | Simplest correct option now; splitting them is a Phase 8 scaling decision |
| Contracts | `RiskAssessment` Pydantic model generated from the Zod-generated JSON Schema (`lumen_ml.gen_contracts`, checked in tests) | One definition across languages (ADR-0012) |

## Results (20,000 rows, seed 42)

| Metric | Holdout | Gate |
|---|---|---|
| AUC | 0.838 | ≥ 0.75 |
| KS | 0.533 | ≥ 0.35 |
| Brier | 0.099 | ≤ 0.15 |
| Disparate impact (B/A approvals) | 0.96 | 0.8–1.25 |
| Equal opportunity difference | 0.005 | ≤ 0.10 |

Logistic regression slightly beat XGBoost on validation (0.839 vs 0.837): the synthetic risk is close to linear in log-odds, so the simpler, more explainable model is selected.

## Consequences

- Real data would need new gates calibrated on its default rate, plus drift monitoring (M-ML04, M-ML05), planned for Phase 7.
- Counterfactual fairness (M-F03) is trivially satisfied by the model because the sensitive attribute is not a feature; it becomes meaningful for LLM rationales in Phase 5 (DS-06).
- Changing features is a breaking change for the `score_application` tool contract and needs a new contract version.
