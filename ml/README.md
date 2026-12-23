# lumen-ml

The Python part of Lumen (ADR-0012, ADR-0015): the credit risk model and everything around it.

| Module | Responsibility |
|---|---|
| `lumen_ml/synthetic.py` | Seeded synthetic SMB dataset with a known risk function and a synthetic sensitive attribute |
| `lumen_ml/features.py` | Raw financials → policy ratios; shared by training and serving |
| `lumen_ml/models.py` | Candidate models and exact feature contributions (SHAP values) |
| `lumen_ml/evaluation.py`, `fairness.py` | AUC, KS, Brier, calibration; disparate impact, equal opportunity |
| `lumen_ml/train.py`, `promote.py` | MLflow tracking, gates, registry (`candidate`), human-approved promotion (`production`) |
| `lumen_ml/bands.py` | Risk bands A–E from policy section 5.1 |
| `lumen_ml/serving/` | `RiskScorer`, FastAPI model server, `lumen-risk` MCP server |
| `lumen_ml/contracts_models.py` | Generated from the shared JSON Schema; do not edit |

All commands are in [`docs/development.md`](../docs/development.md#6-python-ml).
